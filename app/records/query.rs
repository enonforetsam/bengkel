//! Query a validated, insertion-ordered database. The index owns only derived
//! data: rebuild it on schema changes and update it after each row mutation.
use crate::model::{fold, trim, Database, Field, Filter, Row, Sort, View};
use serde_json::Value;
use std::cmp::Ordering;
use std::collections::BTreeMap;

// The browser already owns the original strings. Keep its locale-aware,
// numeric English collation without allocating two strings per comparison.
#[cfg(target_arch = "wasm32")]
#[link(wasm_import_module = "env")]
extern "C" {
    fn compare_text(a: u32, b: u32, field: u32) -> i32;
}

// The common English subset sorts space, numbers, then letters. Compare
// numeric runs by significant length and digits, never parsed floats.
pub(crate) fn natural(left: &str, right: &str) -> Ordering {
    fn significant(digits: &[u8]) -> &[u8] {
        &digits[digits.iter().take_while(|&&d| d == b'0').count()..]
    }
    let (mut a, mut b) = (left.as_bytes(), right.as_bytes());
    while !a.is_empty() && !b.is_empty() {
        if a[0].is_ascii_digit() && b[0].is_ascii_digit() {
            let digits = |s: &[u8]| s.iter().take_while(|c| c.is_ascii_digit()).count();
            let (x, y) = (digits(a), digits(b));
            let (l, r) = (significant(&a[..x]), significant(&b[..y]));
            let cmp = l.len().cmp(&r.len()).then_with(|| l.cmp(r));
            if cmp != Ordering::Equal {
                return cmp;
            }
            a = &a[x..];
            b = &b[y..];
        } else {
            let cmp = a[0].cmp(&b[0]);
            if cmp != Ordering::Equal {
                return cmp;
            }
            a = &a[1..];
            b = &b[1..];
        }
    }
    a.len().cmp(&b.len())
}

// A validated number is finite. NaN here and "" in text columns mean
// unassigned. An explicit false (0) is filled, unlike a missing checkbox.
enum Column {
    Number(Vec<f64>),
    Text(Vec<TextKey>),
}

pub(crate) fn number(field: &Field, raw: &str) -> f64 {
    match field.kind.as_str() {
        "select" => field
            .options
            .iter()
            .position(|s| s == raw)
            .map_or(f64::NAN, |i| i as f64),
        "date" => raw
            .bytes()
            .filter(u8::is_ascii_digit)
            .fold(0u32, |n, b| n * 10 + u32::from(b - b'0')) as f64,
        _ => raw.parse().unwrap_or(f64::NAN),
    }
}

fn numeric(field: &Field, row: &Row) -> f64 {
    match row.values.get(&field.id) {
        Some(Value::Bool(v)) => u8::from(*v) as f64,
        Some(Value::String(s)) if !s.is_empty() => number(field, s),
        _ => f64::NAN,
    }
}

struct TextKey {
    folded: String,
    simple: bool,
}

impl TextKey {
    fn new(raw: &str) -> Self {
        // ICU chunks very long digit runs. Leave them and any locale-sensitive
        // characters (including punctuation) to the browser's collator.
        let simple =
            raw.len() <= 254 && raw.bytes().all(|c| c == b' ' || c.is_ascii_alphanumeric());
        Self {
            folded: fold(raw),
            simple,
        }
    }
}

fn text(field: &Field, row: &Row) -> TextKey {
    TextKey::new(
        row.values
            .get(&field.id)
            .and_then(Value::as_str)
            .unwrap_or(""),
    )
}

fn update_slot<T>(values: &mut Vec<T>, i: usize, new: Option<T>) {
    match new {
        None => {
            values.remove(i);
        }
        Some(value) if i == values.len() => values.push(value),
        Some(value) => values[i] = value,
    }
}

impl Column {
    fn build(field: &Field, rows: &[Row]) -> Self {
        match field.kind.as_str() {
            "number" | "checkbox" | "select" | "date" => {
                Self::Number(rows.iter().map(|r| numeric(field, r)).collect())
            }
            _ => Self::Text(rows.iter().map(|r| text(field, r)).collect()),
        }
    }

    fn update(&mut self, field: &Field, i: usize, row: Option<&Row>) {
        match self {
            Self::Number(values) => update_slot(values, i, row.map(|r| numeric(field, r))),
            Self::Text(values) => update_slot(values, i, row.map(|r| text(field, r))),
        }
    }

    fn compare(&self, _field: usize, a: usize, b: usize, desc: bool) -> Ordering {
        let cmp = match self {
            Self::Number(n) => match n[a].partial_cmp(&n[b]) {
                Some(cmp) => cmp,
                None => return n[a].is_nan().cmp(&n[b].is_nan()),
            },
            Self::Text(t) => {
                let (l, r) = (&t[a], &t[b]);
                if l.folded.is_empty() || r.folded.is_empty() {
                    return l.folded.is_empty().cmp(&r.folded.is_empty());
                }
                #[cfg(target_arch = "wasm32")]
                if !l.simple || !r.simple {
                    // SAFETY: matching rows and field order are provided by
                    // the host during this synchronous call. No pointers cross.
                    let order = unsafe { compare_text(a as u32, b as u32, _field as u32) }.cmp(&0);
                    return if desc { order.reverse() } else { order };
                }
                natural(&l.folded, &r.folded)
            }
        };
        if desc {
            cmp.reverse()
        } else {
            cmp
        }
    }
}

struct Condition<'a> {
    column: &'a Column,
    op: &'a str,
    target: String,
    numeric: f64,
}

impl Condition<'_> {
    fn matches(&self, i: usize) -> bool {
        match self.column {
            Column::Number(values) => {
                let n = values[i];
                match self.op {
                    "empty" => n.is_nan(),
                    "filled" => !n.is_nan(),
                    "checked" => n == 1.,
                    "unchecked" => n != 1.,
                    _ if n.is_nan() => false,
                    "eq" => n == self.numeric,
                    "neq" => n != self.numeric,
                    "lt" => n < self.numeric,
                    "lte" => n <= self.numeric,
                    "gt" => n > self.numeric,
                    "gte" => n >= self.numeric,
                    _ => false,
                }
            }
            Column::Text(values) => {
                let s = &values[i].folded;
                match self.op {
                    "empty" => s.is_empty(),
                    "filled" => !s.is_empty(),
                    _ if s.is_empty() => false,
                    "eq" => s == &self.target,
                    "neq" => s != &self.target,
                    "starts" => s.starts_with(&self.target),
                    "ends" => s.ends_with(&self.target),
                    "contains" => s.contains(&self.target),
                    "notContains" => !s.contains(&self.target),
                    _ => false,
                }
            }
        }
    }
}

// Separate folded cells to prevent matches spanning two fields. The rare
// query containing the separator itself is checked against individual cells.
fn search_key(row: &Row) -> String {
    let mut out = String::new();
    for value in row.values.values().filter_map(Value::as_str) {
        if !out.is_empty() {
            out.push('\0');
        }
        if value.is_ascii() {
            let offset = out.len();
            out.push_str(value);
            out[offset..].make_ascii_lowercase();
        } else {
            out.push_str(&fold(value));
        }
    }
    out
}

struct Order {
    filters: Vec<Filter>,
    sort: Vec<Sort>,
    any: bool,
    rows: Vec<usize>,
    pending: Option<usize>,
}

impl Order {
    fn matches(&self, view: &View) -> bool {
        self.any == (view.mode == "any") && self.filters == view.filters && self.sort == view.sort
    }
}

pub struct Index {
    columns: Vec<Option<Column>>,
    search: Option<Vec<String>>,
    // Most desks alternate between the table, board and calendar. Cache
    // the ordering independently of transient search terms and pagination.
    recent: Vec<Order>,
}

impl Index {
    pub fn new(db: &Database) -> Self {
        Self {
            columns: db.fields.iter().map(|_| None).collect(),
            search: None,
            recent: Vec::new(),
        }
    }

    pub fn update(&mut self, db: &Database, i: usize, deleted: bool) {
        let row = (!deleted).then(|| &db.rows[i]);
        for (col, field) in self.columns.iter_mut().zip(&db.fields) {
            if let Some(col) = col {
                col.update(field, i, row);
            }
        }
        if let Some(values) = &mut self.search {
            update_slot(values, i, row.map(search_key));
        }
        // For one edit, remove the old rank and insert the new one by binary
        // search on next use. Rebuild cold views after a batch of changes.
        self.recent.retain_mut(|order| {
            if order.pending.is_some() {
                return false;
            }
            order.rows.retain(|&j| j != i);
            if deleted {
                for j in &mut order.rows {
                    if *j > i {
                        *j -= 1;
                    }
                }
            } else {
                order.pending = Some(i);
            }
            true
        });
    }

    fn order(&mut self, db: &Database, v: &View) {
        let cached = self.recent.iter().position(|entry| entry.matches(v));
        let mut order = match cached {
            Some(i) => self.recent.remove(i),
            None => Order {
                filters: v.filters.clone(),
                sort: v.sort.clone(),
                any: v.mode == "any",
                rows: Vec::with_capacity(db.rows.len()),
                pending: None,
            },
        };
        if cached.is_none() || order.pending.is_some() {
            let index = |id: &str| {
                db.fields
                    .iter()
                    .position(|f| f.id == id)
                    .expect("validated view")
            };
            for id in v
                .filters
                .iter()
                .map(|f| &f.field)
                .chain(v.sort.iter().map(|s| &s.field))
            {
                let i = index(id);
                self.columns[i].get_or_insert_with(|| Column::build(&db.fields[i], &db.rows));
            }
            let column = |i: usize| self.columns[i].as_ref().expect("indexed above");
            let filters: Vec<_> = v
                .filters
                .iter()
                .map(|rule| {
                    let i = index(&rule.field);
                    let col = column(i);
                    Condition {
                        column: col,
                        op: &rule.op,
                        target: fold(&rule.value),
                        numeric: if matches!(col, Column::Number(_)) && !rule.value.is_empty() {
                            number(&db.fields[i], &rule.value)
                        } else {
                            f64::NAN
                        },
                    }
                })
                .collect();
            let keys: Vec<_> = v
                .sort
                .iter()
                .map(|sort| {
                    let i = index(&sort.field);
                    (column(i), i, sort.direction == "desc")
                })
                .collect();
            let matches = |i| {
                filters.is_empty()
                    || if order.any {
                        filters.iter().any(|f| f.matches(i))
                    } else {
                        filters.iter().all(|f| f.matches(i))
                    }
            };
            let compare = |a: &usize, b: &usize| {
                for (col, field, desc) in &keys {
                    let cmp = col.compare(*field, *a, *b, *desc);
                    if cmp != Ordering::Equal {
                        return cmp;
                    }
                }
                // Original row order breaks ties, even on descending sorts.
                a.cmp(b)
            };
            if let Some(i) = order.pending.take() {
                if matches(i) {
                    let at = order.rows.binary_search_by(|k| compare(k, &i)).unwrap_err();
                    order.rows.insert(at, i);
                }
            } else {
                order
                    .rows
                    .extend((0..db.rows.len()).filter(|&i| matches(i)));
                if !keys.is_empty() {
                    order.rows.sort_unstable_by(compare);
                }
            }
        }
        self.recent.insert(0, order);
        self.recent.truncate(4);
    }

    pub fn query(&mut self, db: &Database, view: &View, search: &str) -> Vec<usize> {
        self.order(db, view);
        let rows = &self.recent[0].rows;
        let q = fold(trim(search));
        if q.is_empty() {
            return rows.clone();
        }
        if q.contains('\0') {
            return rows
                .iter()
                .copied()
                .filter(|&i| {
                    db.rows[i]
                        .values
                        .values()
                        .filter_map(Value::as_str)
                        .any(|s| fold(s).contains(&q))
                })
                .collect();
        }
        let keys = self
            .search
            .get_or_insert_with(|| db.rows.iter().map(search_key).collect());
        rows.iter()
            .copied()
            .filter(|&i| keys[i].contains(&q))
            .collect()
    }
}

/// Only occupied buckets cross the bridge. The renderer retains field-option
/// order, including empty lanes, and the current calendar month's day grid.
pub fn buckets(db: &Database, view: &View, indices: &[usize]) -> BTreeMap<String, Vec<usize>> {
    let id = match view.kind.as_str() {
        "board" => &view.group,
        "calendar" => &view.date,
        _ => return BTreeMap::new(),
    };
    let Some(field) = db.fields.iter().find(|f| f.id == *id) else {
        return BTreeMap::new();
    };
    let mut groups: BTreeMap<&str, Vec<usize>> = BTreeMap::new();
    for &i in indices {
        let raw = db.rows[i].values.get(id);
        let key = if field.kind == "checkbox" {
            if raw.and_then(Value::as_bool) == Some(true) {
                "true"
            } else {
                "false"
            }
        } else {
            raw.and_then(Value::as_str).unwrap_or("")
        };
        groups.entry(key).or_default().push(i);
    }
    groups
        .into_iter()
        .map(|(key, rows)| (key.to_owned(), rows))
        .collect()
}

fn signed_decimal(value: &str) -> bool {
    let Some(raw) = value.strip_prefix(['+', '-']) else {
        return false;
    };
    let digits = |s: &str| !s.is_empty() && s.bytes().all(|b| b.is_ascii_digit());
    match raw.split_once('.') {
        Some((whole, fraction)) => digits(whole) && digits(fraction),
        None => digits(raw),
    }
}

fn quoted(out: &mut String, value: &str) {
    out.push('"');
    // Formulas must remain literal text in spreadsheets. Preserve ordinary
    // signed decimals without adding an apostrophe to numeric values.
    if trim(value).starts_with(['=', '+', '@', '-']) && !signed_decimal(value) {
        out.push('\'');
    }
    let mut parts = value.split('"');
    out.push_str(parts.next().unwrap_or(""));
    for rest in parts {
        out.push_str("\"\"");
        out.push_str(rest);
    }
    out.push('"');
}

pub fn csv(db: &Database, view: &View, indices: &[usize]) -> String {
    let fields: Vec<_> = db
        .fields
        .iter()
        .filter(|f| !view.hidden.contains(&f.id))
        .collect();
    let mut out = String::from("\u{feff}");
    for (j, field) in fields.iter().enumerate() {
        if j > 0 {
            out.push(',');
        }
        quoted(&mut out, &field.name);
    }
    out.push_str("\r\n");
    for &i in indices {
        let row = &db.rows[i];
        for (j, field) in fields.iter().enumerate() {
            if j > 0 {
                out.push(',');
            }
            quoted(
                &mut out,
                match row.values.get(&field.id) {
                    Some(Value::String(value)) => value,
                    Some(Value::Bool(true)) => "true",
                    Some(Value::Bool(false)) => "false",
                    _ => "",
                },
            );
        }
        out.push_str("\r\n");
    }
    out
}

#[cfg(test)]
#[path = "query_tests.rs"]
mod tests;
