//! In-process engine for custom workspace databases. The Wasm module has no
//! filesystem or network imports. JavaScript owns presentation and snapshots.
//! Keep the validated columns and indexes live between keystrokes.
mod model;
mod paged;
mod query;

use model::{Database, Row, View};
use query::Index;
use serde::{Deserialize, Serialize};
use std::cell::RefCell;

const SLOTS: usize = 4;
const MAX_INPUT: usize = 66 * 1024 * 1024;

struct Table {
    db: Database,
    index: Index,
    result: Vec<usize>,
    prior: Vec<u8>,
}
impl Table {
    fn new(db: Database) -> Self {
        let index = Index::new(&db);
        Self {
            db,
            index,
            result: Vec::new(),
            prior: Vec::new(),
        }
    }

    fn header(&mut self) -> Result<Vec<u8>, String> {
        let rows = std::mem::take(&mut self.db.rows);
        let result = encode(&self.db);
        self.db.rows = rows;
        result
    }

    fn update_header(&mut self, mut next: Database) -> Result<Vec<u8>, String> {
        if !next.rows.is_empty() || self.db.id != next.id {
            return Err("Invalid database update.".into());
        }
        // A view, field name or display change never needs a scan of the records.
        let changed = next.fields.len() != self.db.fields.len()
            || next
                .fields
                .iter()
                .zip(&self.db.fields)
                .any(|(a, b)| a.id != b.id || a.kind != b.kind || a.options != b.options);
        if changed {
            next.rows = std::mem::take(&mut self.db.rows);
        }
        if let Err(e) = model::validate(&mut next) {
            if changed {
                self.db.rows = next.rows;
            }
            return Err(e);
        }
        if changed {
            self.index = Index::new(&next);
        } else {
            next.rows = std::mem::take(&mut self.db.rows);
        }
        self.db = next;
        self.prior.clear();
        self.header()
    }

    fn run(&mut self, op: u32, arg: usize, bytes: &[u8]) -> Result<Vec<u8>, String> {
        match op {
            1 => {
                let row: Option<Row> = decode(bytes)?;
                let deleted = row.is_none();
                model::change_row(&mut self.db, arg, row)?;
                self.index.update(&self.db, arg, deleted);
                self.prior.clear();
                Ok(Vec::new())
            }
            2..=5 => {
                let Request { mut view, search } = decode(bytes)?;
                if self.prior != bytes {
                    model::validate_view(&self.db, &mut view)?;
                    self.result = self.index.query(&self.db, &view, &search);
                    self.prior.clear();
                    self.prior.extend_from_slice(bytes);
                }
                let indices = &self.result;
                match op {
                    2 => encode(indices),
                    3 => Ok(query::csv(&self.db, &view, indices).into_bytes()),
                    4 => {
                        let groups = query::buckets(&self.db, &view, indices);
                        encode(&(indices.len(), groups))
                    }
                    _ => {
                        const PAGE: usize = 40;
                        let page = arg.min(indices.len().saturating_sub(1) / PAGE);
                        let start = page * PAGE;
                        encode(&(
                            indices.len(),
                            page,
                            &indices[start..(start + PAGE).min(indices.len())],
                        ))
                    }
                }
            }
            6 => self.update_header(decode(bytes)?),
            7 => {
                model::drop_field(&mut self.db, &decode::<String>(bytes)?)?;
                self.prior.clear();
                self.index = Index::new(&self.db);
                encode(&self.db)
            }
            8 => {
                let id: String = decode(bytes)?;
                let count = self
                    .db
                    .rows
                    .iter()
                    .filter(|r| r.values.get(&id).is_some_and(|v| v.as_str() != Some("")))
                    .count();
                encode(&count)
            }
            9 => {
                let id: String = decode(bytes)?;
                encode(&self.db.rows.iter().position(|r| r.id == id))
            }
            _ => Err("Invalid record operation.".into()),
        }
    }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Request {
    view: View,
    search: String,
}

fn decode<'a, T: Deserialize<'a>>(bytes: &'a [u8]) -> Result<T, String> {
    serde_json::from_slice(bytes).map_err(|_| "Invalid database structure or field value.".into())
}
fn encode<T: Serialize + ?Sized>(x: &T) -> Result<Vec<u8>, String> {
    serde_json::to_vec(x).map_err(|_| "Could not encode database.".into())
}

#[derive(Default)]
struct Engine {
    input: Vec<u8>,
    output: Vec<u8>,
    tables: [Option<Table>; SLOTS],
    paged: Option<paged::Table>,
}
impl Engine {
    fn run(&mut self, slot: usize, op: u32, arg: usize) -> Result<Vec<u8>, String> {
        if op == 20 {
            self.paged = None;
            let mut table = paged::Table::new(decode(&self.input)?)?;
            table.reserve(arg)?;
            self.paged = Some(table);
            return Ok(Vec::new());
        }
        if op == 27 {
            return paged::summary(&self.input, arg);
        }
        if op == 28 {
            return encode(&paged::candidates(&self.input));
        }
        if (21..=26).contains(&op) {
            return self
                .paged
                .as_mut()
                .ok_or("Reopen this database.")?
                .run(op, arg, &self.input);
        }
        let table = self.tables.get_mut(slot).ok_or("Invalid database slot.")?;
        if op == 0 {
            *table = None;
            let mut db: Database = decode(&self.input)?;
            model::validate(&mut db)?;
            let mut new = Table::new(db);
            let header = new.header()?;
            *table = Some(new);
            return Ok(header);
        }
        if op == 10 {
            *table = None;
            return Ok(Vec::new());
        }
        table
            .as_mut()
            .ok_or("Reopen this database.")?
            .run(op, arg, &self.input)
    }
}

thread_local! {static ENGINE:RefCell<Engine>=RefCell::default();}

// Only offsets into engine-owned buffers cross the ABI. No raw pointer from
// the caller is ever dereferenced by Rust.
#[no_mangle]
pub extern "C" fn reserve(n: usize) -> *mut u8 {
    if n > MAX_INPUT {
        return std::ptr::null_mut();
    }
    ENGINE.with_borrow_mut(|engine| {
        engine.input.resize(n, 0);
        engine.input.as_mut_ptr()
    })
}
#[no_mangle]
pub extern "C" fn execute(slot: usize, op: u32, arg: usize) -> i32 {
    ENGINE.with_borrow_mut(|engine| {
        let result = engine.run(slot, op, arg);
        if engine.input.capacity() > 1024 * 1024 {
            engine.input = Vec::new();
        }
        let failed = result.is_err();
        engine.output = result.unwrap_or_else(|e| e.into_bytes());
        let n = engine.output.len() as i32;
        if failed {
            -n
        } else {
            n
        }
    })
}
#[no_mangle]
pub extern "C" fn output() -> *const u8 {
    ENGINE.with_borrow(|engine| engine.output.as_ptr())
}
