//! Column projections for databases stored in IndexedDB. The worker retains
//! IDs, folded search keys and requested numeric columns. Original row objects
//! cross the Wasm boundary only at validation time. Stable zero-based slots
//! survive deletion, so page reads never require rewriting later batches.
use crate::{
    decode, encode,
    model::{self, fold, trim, Database, Field, Row, View},
    query::{natural, number},
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    cmp::Ordering,
    collections::{hash_map::Entry, BTreeMap, HashMap},
};
use unicode_normalization::{char::is_combining_mark, UnicodeNormalization};

#[cfg(test)]
#[path = "paged_tests.rs"]
mod tests;

const BATCH: usize = 4096;
const BLOCK: usize = 128;
const HEADER: &[u8] = b"BKP1";
const CORRUPT: &str = "Invalid database index. Reopen the database or restore a backup.";
const DUPLICATE: &str = "Each record ID must be unique.";
const FULL: &str = "Not enough memory for this index. Close other tabs and try again.";
type Result<T> = std::result::Result<T, String>;
type Id = [u8; 16];

fn id(key: &str) -> Result<Id> {
    if key.len() != 32 || !key.bytes().all(|b| matches!(b,b'0'..=b'9'|b'a'..=b'f')) {
        return Err("Invalid record ID.".into());
    }
    Ok(u128::from_str_radix(key, 16)
        .map_err(|_| CORRUPT)?
        .to_be_bytes())
}

fn word(bytes: &mut &[u8]) -> Result<usize> {
    let (head, tail) = bytes.split_at_checked(4).ok_or(CORRUPT)?;
    *bytes = tail;
    Ok(u32::from_le_bytes(head.try_into().unwrap()) as usize)
}
fn put(out: &mut Vec<u8>, n: usize) {
    out.extend_from_slice(&(n as u32).to_le_bytes());
}
fn header(db: &Database, start: usize, length: usize) -> Result<Vec<u8>> {
    if !(1..=BATCH).contains(&length)
        || start
            .checked_add(length)
            .is_none_or(|n| n > u32::MAX as usize)
    {
        return Err("Invalid database batch.".into());
    }
    let mut out = HEADER.to_vec();
    out.extend_from_slice(&id(&db.id)?);
    put(&mut out, db.fields.len());
    put(&mut out, start);
    put(&mut out, length);
    Ok(out)
}

// Each value has a trailing separator so substring queries cannot bridge
// columns. Control characters used here are handled cell by cell on search.
fn project(out: &mut Vec<u8>, fields: &[Field], row: &Row) -> Result<()> {
    out.extend_from_slice(&id(&row.id)?);
    let index = out.len();
    let start = index + 4 * fields.len();
    out.resize(start, 0);
    for (i, f) in fields.iter().enumerate() {
        match row.values.get(&f.id) {
            Some(Value::String(s)) if s.is_ascii() => {
                let at = out.len();
                out.extend_from_slice(s.as_bytes());
                out[at..].make_ascii_lowercase();
            }
            Some(Value::String(s)) => out.extend_from_slice(fold(s).as_bytes()),
            Some(Value::Bool(v)) => out.push(if *v { 1 } else { 2 }),
            _ => {}
        }
        out.push(0);
        let n = (out.len() - start) as u32;
        out[index + 4 * i..index + 4 * i + 4].copy_from_slice(&n.to_le_bytes());
    }
    Ok(())
}

// The projection wire format is little-endian. One row has 16 ID bytes,
// one cumulative byte offset per field, then the folded text. A tombstone
// has all zero offsets. Never trust offsets or UTF-8 supplied by IndexedDB.
struct Record<'a> {
    key: Id,
    text: &'a str,
    ends: &'a [u8],
}
impl<'a> Record<'a> {
    fn read(data: &mut &'a [u8], width: usize) -> Result<Self> {
        let (meta, body) = data.split_at_checked(16 + 4 * width).ok_or(CORRUPT)?;
        let key = meta[..16].try_into().unwrap();
        let ends = &meta[16..];
        let n = word(&mut &ends[ends.len() - 4..])?;
        let (raw, rest) = body.split_at_checked(n).ok_or(CORRUPT)?;
        let text = std::str::from_utf8(raw).map_err(|_| CORRUPT)?;
        let mut cursor = ends;
        let mut prev = 0;
        for _ in 0..width {
            let end = word(&mut cursor)?;
            if n == 0 && end == 0 {
                continue;
            }
            if end <= prev || raw.get(end - 1) != Some(&0) {
                return Err(CORRUPT.into());
            }
            prev = end;
        }
        *data = rest;
        Ok(Self { key, text, ends })
    }
}

// Four-byte grams form a compact, conservative block filter. A negative
// result skips all 128 records. A positive result always gets an exact check.
fn gram(bytes: &[u8]) -> usize {
    let word = u32::from_le_bytes(bytes.try_into().unwrap());
    ((word ^ (word >> 16)).wrapping_mul(0x9e3779b1) >> 20) as usize
}

// Small sidecar kept separately from the full table. A targeted search
// can open its few candidate IndexedDB blocks while the worker warms up.
const SUMMARY: usize = 4 + 512 + 4;
fn checksum(bytes: &[u8]) -> u32 {
    let mut state = 0x5bb07b8fu32;
    for word in bytes.chunks_exact(4) {
        state = state
            .rotate_left(5)
            .wrapping_add(u32::from_le_bytes(word.try_into().unwrap()));
    }
    state
}
pub fn summary(input: &[u8], start: usize) -> Result<Vec<u8>> {
    if input.len() < 32 || !input.starts_with(HEADER) {
        return Err(CORRUPT.into());
    }
    let mut bytes = &input[20..];
    let width = word(&mut bytes)?;
    if !(1..=32).contains(&width) || word(&mut bytes)? != start {
        return Err(CORRUPT.into());
    }
    let length = word(&mut bytes)?;
    if !(1..=BATCH).contains(&length)
        || start
            .checked_add(length)
            .is_none_or(|n| n > u32::MAX as usize)
    {
        return Err(CORRUPT.into());
    }
    let mut out = Vec::with_capacity(length.div_ceil(BLOCK) * SUMMARY);
    for first in (0..length).step_by(BLOCK) {
        let mut bits = [0u64; 64];
        for _ in first..(first + BLOCK).min(length) {
            for raw in Record::read(&mut bytes, width)?.text.as_bytes().windows(4) {
                let k = gram(raw);
                bits[k / 64] |= 1u64 << (k % 64);
            }
        }
        let at = out.len();
        put(&mut out, start + first);
        for b in bits {
            out.extend_from_slice(&b.to_le_bytes())
        }
        let end = checksum(&out[at..]);
        out.extend_from_slice(&end.to_le_bytes());
    }
    if !bytes.is_empty() {
        return Err(CORRUPT.into());
    }
    Ok(out)
}
pub fn candidates(mut bytes: &[u8]) -> Option<Vec<u32>> {
    let n = word(&mut bytes).ok()?;
    let (term, groups) = bytes.split_at_checked(n)?;
    if groups.is_empty() || groups.len() % SUMMARY != 0 {
        return None;
    }
    let term = fold(trim(std::str::from_utf8(term).ok()?));
    if term.len() < 4 {
        return None;
    }
    let grams: Vec<_> = term.as_bytes().windows(4).take(128).map(gram).collect();
    let mut found = Vec::new();
    let mut prior = None;
    for record in groups.chunks_exact(SUMMARY) {
        let (group, tail) = record.split_at(SUMMARY - 4);
        if checksum(group) != u32::from_le_bytes(tail.try_into().ok()?) {
            return None;
        }
        let start = u32::from_le_bytes(group[..4].try_into().ok()?);
        if prior.is_some_and(|prev| start <= prev || start - prev > BLOCK as u32) {
            return None;
        }
        prior = Some(start);
        if grams
            .iter()
            .all(|&k| group[4 + k / 8] & (1u8 << (k % 8)) != 0)
        {
            found.push(start);
            if found.len() > 48 {
                return None;
            }
        }
    }
    Some(found)
}
struct Block {
    ids: Vec<Id>,
    text: String,
    offsets: Vec<u32>,
    bits: [u64; 64],
}
impl Block {
    fn new(width: usize) -> Self {
        Self {
            ids: Vec::with_capacity(BLOCK),
            text: String::new(),
            offsets: {
                let mut v = Vec::with_capacity(width * BLOCK + 1);
                v.push(0);
                v
            },
            bits: [0; 64],
        }
    }
    fn add(&mut self, record: &Record) {
        let start = self.text.len();
        self.ids.push(record.key);
        self.text.push_str(record.text);
        for bytes in record.ends.chunks_exact(4) {
            self.offsets
                .push(start as u32 + u32::from_le_bytes(bytes.try_into().unwrap()));
        }
        for bytes in record.text.as_bytes().windows(4) {
            let k = gram(bytes);
            self.bits[k / 64] |= 1u64 << (k % 64);
        }
    }
    fn contains(&self, grams: &[usize]) -> bool {
        grams
            .iter()
            .all(|&k| self.bits[k / 64] & (1u64 << (k % 64)) != 0)
    }
    #[inline]
    fn cell(&self, i: usize) -> &str {
        let start = self.offsets[i] as usize;
        let end = self.offsets[i + 1] as usize;
        if start == end {
            ""
        } else {
            &self.text[start..end - 1]
        }
    }
    fn write(&self, out: &mut Vec<u8>, i: usize, width: usize) {
        out.extend_from_slice(&self.ids[i]);
        let offsets = &self.offsets[i * width..=(i + 1) * width];
        let start = offsets[0];
        for &end in &offsets[1..] {
            put(out, (end - start) as usize)
        }
        out.extend_from_slice(&self.text.as_bytes()[start as usize..offsets[width] as usize]);
    }
    fn replace(&mut self, i: usize, width: usize, record: &Record) {
        let at = i * width;
        let start = self.offsets[at] as usize;
        let end = self.offsets[at + width] as usize;
        self.text.replace_range(start..end, record.text);
        let delta = record.text.len() as i32 - (end - start) as i32;
        for n in &mut self.offsets[at + width + 1..] {
            *n = n.wrapping_add_signed(delta)
        }
        for (ix, bytes) in record.ends.chunks_exact(4).enumerate() {
            self.offsets[at + ix + 1] =
                start as u32 + u32::from_le_bytes(bytes.try_into().unwrap());
        }
        self.bits.fill(0);
        for bytes in self.text.as_bytes().windows(4) {
            let k = gram(bytes);
            self.bits[k / 64] |= 1u64 << (k % 64);
        }
    }
}

#[derive(Deserialize)]
struct Request {
    op: String,
    view: View,
    #[serde(default)]
    search: String,
    #[serde(default)]
    page: usize,
    limit: Option<usize>,
    #[serde(default)]
    month: String,
    #[serde(default)]
    day: String,
}
#[derive(Deserialize)]
struct Range {
    start: usize,
    length: usize,
}
#[derive(Deserialize)]
struct Mutation {
    op: String,
    id: String,
    row: Option<Row>,
}
#[derive(Default, Serialize)]
struct Group {
    count: usize,
    rows: Vec<u32>,
}

struct Ranking {
    view: View,
    search: String,
    slots: Vec<u32>,
}
pub struct Table {
    schema: Database,
    blocks: Vec<Block>,
    ids: HashMap<Id, u32>,
    slots: usize,
    columns: Vec<Option<Vec<f64>>>,
    recent: Option<Ranking>,
}
impl Table {
    pub fn reserve(&mut self, slots: usize) -> Result<()> {
        self.ids
            .try_reserve(slots.min(2_000_000))
            .map_err(|_| FULL.into())
    }
    pub fn new(mut schema: Database) -> Result<Self> {
        if !schema.rows.is_empty() {
            return Err("Expected empty database definition.".into());
        }
        model::validate(&mut schema)?;
        Ok(Self {
            columns: vec![None; schema.fields.len()],
            schema,
            blocks: vec![],
            ids: HashMap::new(),
            slots: 0,
            recent: None,
        })
    }
    pub fn run(&mut self, op: u32, arg: usize, bytes: &[u8]) -> Result<Vec<u8>> {
        match op {
            21 => {
                let rows: Vec<Row> = decode(bytes)?;
                let mut out = header(&self.schema, self.slots, rows.len())?;
                self.schema.rows = rows;
                let result = model::validate(&mut self.schema);
                let rows = std::mem::take(&mut self.schema.rows);
                result?;
                for row in &rows {
                    project(&mut out, &self.schema.fields, row)?
                }
                self.append(&out)?;
                Ok(out)
            }
            22 => {
                if arg != self.slots {
                    return Err(CORRUPT.into());
                }
                self.append(bytes)?;
                Ok(Vec::new())
            }
            23 => self.query(decode(bytes)?),
            24 => self.mutate(decode(bytes)?),
            25 => {
                let Range { start, length } = decode(bytes)?;
                let mut out = header(&self.schema, start, length)?;
                if start + length > self.slots {
                    return Err(CORRUPT.into());
                }
                for slot in start..start + length {
                    self.blocks[slot / BLOCK].write(
                        &mut out,
                        slot % BLOCK,
                        self.schema.fields.len(),
                    );
                }
                Ok(out)
            }
            26 => encode(&json!({"slots":self.slots,"count":self.ids.len()})),
            _ => Err("Invalid operation.".into()),
        }
    }

    fn append(&mut self, bytes: &[u8]) -> Result<()> {
        let prefix = HEADER.len() + 16 + 4 + 4;
        let length = word(&mut bytes.get(prefix..).ok_or(CORRUPT)?)?;
        let expected = header(&self.schema, self.slots, length)?;
        let mut body = bytes.strip_prefix(&expected[..]).ok_or(CORRUPT)?;
        let width = self.schema.fields.len();
        let mut batch = Vec::with_capacity(length);
        for _ in 0..length {
            let r = Record::read(&mut body, width)?;
            batch.push(r);
        }
        if !body.is_empty() {
            return Err(CORRUPT.into());
        }
        self.ids.try_reserve(length).map_err(|_| FULL)?;
        for (i, r) in batch.iter().enumerate() {
            if r.text.is_empty() {
                continue;
            }
            match self.ids.entry(r.key) {
                Entry::Vacant(entry) => {
                    entry.insert((self.slots + i) as u32);
                }
                Entry::Occupied(_) => {
                    for old in &batch[..i] {
                        if !old.text.is_empty() {
                            self.ids.remove(&old.key);
                        }
                    }
                    return Err(DUPLICATE.into());
                }
            }
        }
        let mut remaining = &batch[..];
        while !remaining.is_empty() {
            let at = self.slots % BLOCK;
            if at == 0 {
                self.blocks.push(Block::new(width))
            }
            let n = (BLOCK - at).min(remaining.len());
            let block = self.blocks.last_mut().unwrap();
            block
                .text
                .reserve_exact(remaining[..n].iter().map(|r| r.text.len()).sum());
            for r in &remaining[..n] {
                block.add(r);
                self.slots += 1;
            }
            remaining = &remaining[n..];
        }
        self.invalidate();
        Ok(())
    }

    fn mutate(&mut self, change: Mutation) -> Result<Vec<u8>> {
        let key = id(&change.id)?;
        let mut packed = Vec::new();
        match (&change.op[..], change.row) {
            ("insert" | "update", Some(row)) if row.id == change.id => {
                model::change_row(&mut self.schema, 0, Some(row))?;
                let row = self.schema.rows.pop().unwrap();
                project(&mut packed, &self.schema.fields, &row)?;
            }
            ("delete", None) => {
                packed.extend_from_slice(&key);
                packed.resize(16 + self.schema.fields.len() * 4, 0);
            }
            _ => return Err("Invalid database edit.".into()),
        }
        let slot = if change.op == "insert" {
            let slot = self.slots;
            let mut bytes = header(&self.schema, slot, 1)?;
            bytes.extend_from_slice(&packed);
            self.append(&bytes)?;
            slot
        } else {
            let slot = *self.ids.get(&key).ok_or("Record no longer exists.")? as usize;
            let width = self.schema.fields.len();
            let record = Record::read(&mut &packed[..], width)?;
            self.blocks[slot / BLOCK].replace(slot % BLOCK, width, &record);
            if change.op == "delete" {
                self.ids.remove(&key);
            }
            self.invalidate();
            slot
        };
        encode(&json!({"slot":slot}))
    }
    fn invalidate(&mut self) {
        self.recent = None;
        self.columns.fill(None);
    }

    fn field(&self, id: &str) -> usize {
        self.schema
            .fields
            .iter()
            .position(|f| f.id == id)
            .expect("validated field")
    }

    fn ensure_column(&mut self, i: usize) {
        let f = &self.schema.fields[i];
        if self.columns[i].is_some()
            || !matches!(f.kind.as_str(), "select" | "checkbox" | "number" | "date")
        {
            return;
        }
        // Only the searchable spelling is persisted. Convert typed keys once
        // on first sort/filter and reuse them across pages.
        let mut values = Vec::with_capacity(self.slots);
        let labels: Vec<_> = f.options.iter().map(|x| fold(x)).collect();
        for b in &self.blocks {
            for slot in 0..b.ids.len() {
                let s = b.cell(slot * self.schema.fields.len() + i);
                let n = if s.is_empty() {
                    f64::NAN
                } else {
                    match f.kind.as_str() {
                        "select" => labels
                            .iter()
                            .position(|x| x == s)
                            .map_or(f64::NAN, |n| n as f64),
                        "checkbox" => u8::from(s == "\x01") as f64,
                        _ => number(f, s),
                    }
                };
                values.push(n);
            }
        }
        self.columns[i] = Some(values);
    }

    fn rank(&mut self, view: &View, term: String) {
        if self.recent.as_ref().is_some_and(|r| {
            r.view.filters == view.filters
                && r.view.sort == view.sort
                && r.view.mode == view.mode
                && r.search == term
        }) {
            return;
        }
        for id in view
            .filters
            .iter()
            .map(|r| &r.field)
            .chain(view.sort.iter().map(|s| &s.field))
        {
            self.ensure_column(self.field(id));
        }
        let mut slots = self.recent.take().map_or_else(Vec::new, |r| r.slots);
        let conditions: Vec<_> = view
            .filters
            .iter()
            .map(|f| {
                let i = self.field(&f.field);
                let target = if self.columns[i].is_some() && !f.value.is_empty() {
                    number(&self.schema.fields[i], &f.value)
                } else {
                    f64::NAN
                };
                Condition {
                    field: i,
                    op: &f.op,
                    target,
                    needle: fold(&f.value),
                    column: self.columns[i].as_deref(),
                }
            })
            .collect();
        let keys: Vec<_> = view
            .sort
            .iter()
            .map(|s| {
                let i = self.field(&s.field);
                (i, self.columns[i].as_deref(), s.direction == "desc")
            })
            .collect();
        let width = self.schema.fields.len();
        let any = view.mode == "any";
        let grams: Vec<_> = term.as_bytes().windows(4).take(128).map(gram).collect();
        let control = term.bytes().any(|b| b <= 2);
        slots.clear();
        if term.is_empty() {
            slots.reserve(self.ids.len());
        }
        if term.is_empty() && conditions.is_empty() && self.slots == self.ids.len() {
            slots.extend(0..self.slots as u32);
        } else {
            for (k, b) in self.blocks.iter().enumerate() {
                if !b.contains(&grams) {
                    continue;
                }
                if !term.is_empty() && !control && conditions.is_empty() {
                    let mut row = 0;
                    let mut last = None;
                    for (offset, _) in b.text.match_indices(&term) {
                        while (b.offsets[(row + 1) * width] as usize) <= offset {
                            row += 1
                        }
                        if last != Some(row) {
                            slots.push((k * BLOCK + row) as u32);
                            last = Some(row);
                        }
                    }
                    continue;
                }
                for row in 0..b.ids.len() {
                    let i = row * width;
                    let start = b.offsets[i] as usize;
                    let end = b.offsets[i + width] as usize;
                    if start == end {
                        continue;
                    }
                    if !term.is_empty() {
                        let found =
                            if control {
                                self.schema.fields.iter().enumerate().any(|(j, f)| {
                                    f.kind != "checkbox" && b.cell(i + j).contains(&term)
                                })
                            } else {
                                b.text[start..end].contains(&term)
                            };
                        if !found {
                            continue;
                        }
                    }
                    let slot = k * BLOCK + row;
                    let matches = |rule: &Condition| rule.matches(slot, b, i);
                    if conditions.is_empty()
                        || if any {
                            conditions.iter().any(matches)
                        } else {
                            conditions.iter().all(matches)
                        }
                    {
                        slots.push(slot as u32);
                    }
                }
            }
        }
        if !keys.is_empty() {
            let text = |slot: usize, col: usize| {
                self.blocks[slot / BLOCK].cell((slot % BLOCK) * width + col)
            };
            // The sort is stable. Equal values always keep insertion order,
            // including ties in descending views and missing values.
            slots.sort_by(|&a, &b| {
                let (a, b) = (a as usize, b as usize);
                for &(i, col, desc) in &keys {
                    let order = if let Some(numbers) = col {
                        match numbers[a].partial_cmp(&numbers[b]) {
                            Some(c) => c,
                            None => {
                                let c = numbers[a].is_nan().cmp(&numbers[b].is_nan());
                                if c.is_eq() {
                                    continue;
                                }
                                return c;
                            }
                        }
                    } else {
                        let (left, right) = (text(a, i), text(b, i));
                        if left.is_empty() || right.is_empty() {
                            let c = left.is_empty().cmp(&right.is_empty());
                            if c.is_eq() {
                                continue;
                            }
                            return c;
                        }
                        compare_text(left, right)
                    };
                    if !order.is_eq() {
                        return if desc { order.reverse() } else { order };
                    }
                }
                Ordering::Equal
            });
        }
        self.recent = Some(Ranking {
            view: view.clone(),
            search: term,
            slots,
        });
    }

    fn query(&mut self, mut req: Request) -> Result<Vec<u8>> {
        model::validate_view(&self.schema, &mut req.view)?;
        let view = &req.view;
        let export = req.op == "export";
        let group = match view.kind.as_str() {
            "board" if !export => Some(view.group.as_str()),
            "calendar" if !export => Some(view.date.as_str()),
            _ => None,
        };
        let limit = if export {
            req.limit.unwrap_or(BATCH).clamp(1, BATCH)
        } else {
            40
        };
        let term = fold(trim(&req.search));
        let mut groups = BTreeMap::new();
        if group.is_none()
            && view.sort.is_empty()
            && view.filters.is_empty()
            && term.is_empty()
            && self.slots == self.ids.len()
        {
            let (page, start, end) = window(self.slots, req.page, limit, export);
            let rows: Vec<_> = (start..end).collect();
            return encode(&json!({"count":self.slots,"page":page,"rows":rows,"groups":{}}));
        }
        self.rank(view, term);
        let slots = &self.recent.as_ref().unwrap().slots;
        let count = slots.len();
        let (page, rows) = if let Some(field) = group {
            if !field.is_empty() {
                let i = self.field(field);
                groups = self.groups(i, slots, &req);
            }
            (0, &slots[..0])
        } else {
            let (page, start, end) = window(count, req.page, limit, export);
            (page, &slots[start..end])
        };
        encode(&json!({"count":count,"page":page,"rows":rows,"groups":groups}))
    }

    fn groups(&self, i: usize, slots: &[u32], req: &Request) -> BTreeMap<String, Group> {
        let f = &self.schema.fields[i];
        let limit = req.limit.unwrap_or(24).clamp(1, BATCH);
        let width = self.schema.fields.len();
        let cell = |s: usize| self.blocks[s / BLOCK].cell((s % BLOCK) * width + i);
        let mut groups = BTreeMap::new();
        if f.kind == "date" {
            let mut days: [Group; 32] = std::array::from_fn(|_| Group::default());
            let month = req.month.as_bytes();
            for &slot in slots {
                let date = cell(slot as usize);
                let raw = date.as_bytes();
                let day = if raw.is_empty() {
                    0
                } else if raw.len() == 10
                    && &raw[..7] == month
                    && raw[8].is_ascii_digit()
                    && raw[9].is_ascii_digit()
                {
                    ((raw[8] - b'0') * 10 + raw[9] - b'0') as usize
                } else {
                    continue;
                };
                let Some(group) = days.get_mut(day) else {
                    continue;
                };
                group.count += 1;
                if date == req.day && group.rows.len() < limit {
                    group.rows.push(slot)
                }
            }
            for (day, group) in days.into_iter().enumerate().filter(|(_, g)| g.count > 0) {
                groups.insert(
                    if day == 0 {
                        String::new()
                    } else {
                        format!("{}-{day:02}", req.month)
                    },
                    group,
                );
            }
        } else {
            let check = f.kind == "checkbox";
            let labels = if check {
                vec!["false".to_owned(), "true".to_owned()]
            } else {
                f.options
                    .iter()
                    .cloned()
                    .chain(std::iter::once(String::new()))
                    .collect()
            };
            let folded: Vec<_> = labels.iter().map(|s| fold(s)).collect();
            let mut lanes: Vec<Group> = labels.iter().map(|_| Group::default()).collect();
            for &slot in slots {
                let value = cell(slot as usize);
                let index = if check {
                    usize::from(value == "\x01")
                } else {
                    folded
                        .iter()
                        .position(|s| s == value)
                        .unwrap_or(labels.len() - 1)
                };
                let group = &mut lanes[index];
                group.count += 1;
                if group.rows.len() < limit {
                    group.rows.push(slot)
                }
            }
            groups.extend(labels.into_iter().zip(lanes).filter(|(_, g)| g.count > 0));
        }
        groups
    }
}

fn window(count: usize, requested: usize, limit: usize, export: bool) -> (usize, usize, usize) {
    let page = if export {
        requested
    } else {
        requested.min(count.saturating_sub(1) / limit)
    };
    let start = page.saturating_mul(limit).min(count);
    (page, start, start.saturating_add(limit).min(count))
}

fn compare_text(left: &str, right: &str) -> Ordering {
    if left == right {
        return Ordering::Equal;
    }
    if left.is_ascii() && right.is_ascii() {
        return natural(left, right);
    }
    let primary = |s: &str| {
        s.nfd()
            .filter(|c| !is_combining_mark(*c))
            .collect::<String>()
    };
    natural(&primary(left), &primary(right)).then_with(|| natural(left, right))
}

struct Condition<'a> {
    field: usize,
    op: &'a str,
    target: f64,
    needle: String,
    column: Option<&'a [f64]>,
}
impl Condition<'_> {
    fn matches(&self, slot: usize, b: &Block, base: usize) -> bool {
        if let Some(values) = self.column {
            let n = values[slot];
            match self.op {
                "empty" => n.is_nan(),
                "filled" => !n.is_nan(),
                "checked" => n == 1.,
                "unchecked" => n != 1.,
                _ if n.is_nan() => false,
                "eq" => n == self.target,
                "neq" => n != self.target,
                "lt" => n < self.target,
                "lte" => n <= self.target,
                "gt" => n > self.target,
                "gte" => n >= self.target,
                _ => false,
            }
        } else {
            let s = b.cell(base + self.field);
            match self.op {
                "empty" => s.is_empty(),
                "filled" => !s.is_empty(),
                _ if s.is_empty() => false,
                "eq" => s == self.needle,
                "neq" => s != self.needle,
                "starts" => s.starts_with(&self.needle),
                "ends" => s.ends_with(&self.needle),
                "contains" => s.contains(&self.needle),
                "notContains" => !s.contains(&self.needle),
                _ => false,
            }
        }
    }
}
