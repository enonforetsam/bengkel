//! Authoritative schema and cell rules for saved databases and pending edits.
//! IDs and decimal strings survive round trips. Only names are trimmed.

use serde::de::{value::MapAccessDeserializer, MapAccess, Visitor};
use serde::{Deserialize, Deserializer, Serialize};
use serde_json::Value;
use std::collections::{HashMap, HashSet};
use unicode_normalization::UnicodeNormalization;

pub const MAX_ROWS: usize = 50_000;
const MAX_FIELDS: usize = 32;
const MAX_VIEWS: usize = 20;
const MAX_FILTERS: usize = 10;
const MAX_SORTS: usize = 5;
const MAX_OPTIONS: usize = 50;
const MAX_NAME: usize = 80;

// Serde's derived struct decoder accepts positional arrays too. Require JSON
// objects at every level, without materializing a second tree of JSON values.
macro_rules! object {
    ($name:ident { $($(#[$attr:meta])* $key:ident : $ty:ty),+ $(,)? }) => {
        #[derive(Clone, Debug, PartialEq, Serialize)]
        pub struct $name {
            $($(#[$attr])* pub $key: $ty,)+
        }

        impl<'de> Deserialize<'de> for $name {
            fn deserialize<D: Deserializer<'de>>(decoder: D) -> Result<Self, D::Error> {
                struct Object;
                impl<'de> Visitor<'de> for Object {
                    type Value = $name;

                    fn expecting(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
                        write!(f, "a {} object", stringify!($name))
                    }

                    fn visit_map<A: MapAccess<'de>>(self, map: A) -> Result<$name, A::Error> {
                        #[derive(Deserialize)]
                        #[serde(deny_unknown_fields)]
                        struct Fields {
                            $($(#[$attr])* $key: $ty,)+
                        }
                        let data = Fields::deserialize(MapAccessDeserializer::new(map))?;
                        Ok($name { $($key: data.$key,)+ })
                    }
                }
                decoder.deserialize_map(Object)
            }
        }
    };
}

object!(Database {
    id: String,
    name: String,
    fields: Vec<Field>,
    rows: Vec<Row>,
    views: Vec<View>,
});
object!(Field {
    id: String,
    name: String,
    #[serde(rename = "type")]
    kind: String,
    options: Vec<String>,
});
object!(Row {
    id: String,
    values: HashMap<String, Value>,
});
object!(View {
    id: String,
    name: String,
    #[serde(rename = "type")]
    kind: String,
    filters: Vec<Filter>,
    #[serde(rename = "match")]
    mode: String,
    sort: Vec<Sort>,
    hidden: Vec<String>,
    group: String,
    date: String,
});
object!(Filter {
    field: String,
    op: String,
    value: String,
});
object!(Sort {
    field: String,
    direction: String,
});

// ECMAScript whitespace includes the BOM, but excludes U+0085.
fn space(c: char) -> bool {
    c == '\u{feff}' || (c.is_whitespace() && c != '\u{85}')
}

pub fn trim(s: &str) -> &str {
    s.trim_matches(space)
}

pub fn fold(s: &str) -> String {
    if s.is_ascii() {
        s.to_ascii_lowercase()
    } else {
        s.nfc().collect::<String>().to_lowercase()
    }
}

fn length(n: usize, min: usize, max: usize, label: &str) -> Result<(), String> {
    if !(min..=max).contains(&n) {
        return Err(format!("Use {min} to {max} {label}."));
    }
    Ok(())
}

// Limits use UTF-16 code units to agree with the editor's maxlength and old
// backups. Byte length is already a safe upper bound for short strings.
fn fits(s: &str, max: usize) -> bool {
    s.len() <= max || s.encode_utf16().take(max + 1).count() <= max
}

fn name(value: &mut String) -> Result<(), String> {
    let trimmed = trim(value);
    if trimmed.is_empty()
        || !fits(trimmed, MAX_NAME)
        || value.chars().any(|c| {
            c.is_control() || matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}')
        })
    {
        return Err(format!("Use a name of 1 to {MAX_NAME} characters."));
    }
    if trimmed.len() != value.len() {
        *value = trimmed.to_owned();
    }
    Ok(())
}

fn id(s: &str) -> Result<(), String> {
    if s.len() != 32 || !s.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')) {
        return Err("Invalid database identifier.".into());
    }
    Ok(())
}

fn duplicate(label: &str) -> String {
    format!("Choose a different {label}. Each must be unique.")
}

fn date(s: &str) -> bool {
    let b = s.as_bytes();
    if b.len() != 10 || b[4] != b'-' || b[7] != b'-' || b[0] == b'0' {
        return false;
    }
    let digits = |bytes: &[u8]| {
        bytes.iter().try_fold(0_u16, |n, &b| {
            b.is_ascii_digit().then(|| n * 10 + u16::from(b - b'0'))
        })
    };
    let (Some(y), Some(m), Some(d)) = (digits(&b[..4]), digits(&b[5..7]), digits(&b[8..])) else {
        return false;
    };
    let last = match m {
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        4 | 6 | 9 | 11 => 30,
        2 if y % 4 == 0 && (y % 100 != 0 || y % 400 == 0) => 29,
        2 => 28,
        _ => return false,
    };
    (1..=last).contains(&d)
}

fn web_address(s: &str) -> bool {
    s.split_once("://").is_some_and(|(scheme, rest)| {
        (scheme.eq_ignore_ascii_case("http") || scheme.eq_ignore_ascii_case("https"))
            && !rest.is_empty()
            && !rest.chars().any(space)
            && url::Url::parse(s).is_ok_and(|url| url.has_host())
    })
}

fn scalar(field: &Field, text: Option<&str>, filter: bool) -> Result<(), String> {
    let max = match field.kind.as_str() {
        "title" => 300,
        "text" => 10_000,
        "number" => 64,
        "url" => 2048,
        _ => MAX_NAME,
    };
    let name = &field.name;
    let Some(s) = text.filter(|s| fits(s, max)) else {
        return Err(format!("Use up to {max} characters for {name}."));
    };
    if filter || field.kind == "title" {
        if trim(s).is_empty() {
            return Err(format!("Enter a value for {name}."));
        }
    } else if s.is_empty() {
        return Ok(());
    }
    match field.kind.as_str() {
        "number" if !s.parse::<f64>().is_ok_and(f64::is_finite) => {
            Err(format!("Enter a number for {name}."))
        }
        "date" if !date(s) => Err(format!(
            "Enter a date between years 1000 and 9999 for {name}."
        )),
        "select" if !field.options.iter().any(|option| option == s) => {
            Err(format!("Choose an existing option for {name}."))
        }
        "url" if !filter && !web_address(s) => Err(format!(
            "Enter a web address starting with https:// or http:// for {name}."
        )),
        _ => Ok(()),
    }
}

fn field<'a>(fields: &'a [Field], key: &str) -> Result<&'a Field, String> {
    fields
        .iter()
        .find(|f| f.id == key)
        .ok_or_else(|| "Choose a field in this database.".into())
}

fn check_filter(f: &Field, rule: &Filter) -> Result<(), String> {
    let kind = f.kind.as_str();
    let supported = match rule.op.as_str() {
        "empty" | "filled" => true,
        "checked" | "unchecked" => kind == "checkbox",
        "eq" | "neq" => kind != "checkbox",
        "lt" | "lte" | "gt" | "gte" => matches!(kind, "number" | "date"),
        "contains" | "notContains" | "starts" | "ends" => matches!(kind, "text" | "title" | "url"),
        _ => false,
    };
    if !supported {
        return Err(format!("Choose a supported filter for {}.", f.name));
    }
    match rule.op.as_str() {
        "empty" | "filled" | "checked" | "unchecked" => {
            if !rule.value.is_empty() {
                return Err("This condition takes no filter value.".into());
            }
            Ok(())
        }
        _ => scalar(f, Some(&rule.value), true),
    }
}

fn check_view(fields: &[Field], v: &mut View) -> Result<(), String> {
    id(&v.id)?;
    name(&mut v.name)?;
    if !matches!(v.kind.as_str(), "table" | "list" | "board" | "calendar")
        || !matches!(v.mode.as_str(), "all" | "any")
    {
        return Err("Invalid database view.".into());
    }
    // A saved board/calendar can be unbound after its field was removed.
    // The separate proposal checker requires usable bindings on new designs.
    if !v.group.is_empty()
        && !matches!(
            field(fields, &v.group)?.kind.as_str(),
            "select" | "checkbox"
        )
    {
        return Err("Group by a select or checkbox field.".into());
    }
    if !v.date.is_empty() && field(fields, &v.date)?.kind != "date" {
        return Err("Choose a date field for the calendar.".into());
    }
    length(v.hidden.len(), 0, MAX_FIELDS, "fields per view")?;
    length(v.filters.len(), 0, MAX_FILTERS, "filters per view")?;
    length(v.sort.len(), 0, MAX_SORTS, "sort fields per view")?;
    let mut seen = HashSet::new();
    for key in &v.hidden {
        field(fields, key)?;
        if key == "title" {
            return Err("Keep the name field visible.".into());
        }
        if !seen.insert(key) {
            return Err(duplicate("hidden field"));
        }
    }
    for rule in &v.filters {
        check_filter(field(fields, &rule.field)?, rule)?;
    }
    seen.clear();
    for sort in &v.sort {
        field(fields, &sort.field)?;
        if !matches!(sort.direction.as_str(), "asc" | "desc") {
            return Err("Choose a sort direction.".into());
        }
        if !seen.insert(&sort.field) {
            return Err(duplicate("sort field"));
        }
    }
    Ok(())
}

pub fn validate_view(db: &Database, view: &mut View) -> Result<(), String> {
    check_view(&db.fields, view)
}

fn check_row(fields: &[Field], row: &Row) -> Result<(), String> {
    id(&row.id)?;
    if !row.values.contains_key("title") {
        return Err("Each record needs a name.".into());
    }
    for (key, value) in &row.values {
        let f = field(fields, key)?;
        if f.kind == "checkbox" {
            if !value.is_boolean() {
                return Err(format!("Choose a checkbox value for {}.", f.name));
            }
        } else {
            scalar(f, value.as_str(), false)?;
        }
    }
    Ok(())
}

/// Validate an incoming snapshot or a detached draft, before installing it.
pub fn validate(db: &mut Database) -> Result<(), String> {
    id(&db.id)?;
    name(&mut db.name)?;
    length(db.fields.len(), 1, MAX_FIELDS, "fields per database")?;
    length(db.views.len(), 1, MAX_VIEWS, "views per database")?;
    length(db.rows.len(), 0, MAX_ROWS, "rows per database")?;
    let mut ids = HashSet::new();
    let mut names = HashSet::new();
    for (i, f) in db.fields.iter_mut().enumerate() {
        if i == 0 {
            if f.id != "title" || f.kind != "title" {
                return Err("Invalid field type or missing name field.".into());
            }
        } else {
            id(&f.id)?;
            if !matches!(
                f.kind.as_str(),
                "text" | "number" | "select" | "checkbox" | "date" | "url"
            ) {
                return Err("Invalid field type or missing name field.".into());
            }
        }
        name(&mut f.name)?;
        if !ids.insert(f.id.as_str()) {
            return Err(duplicate("field ID"));
        }
        if !names.insert(fold(&f.name)) {
            return Err(duplicate("field name"));
        }
        let select = f.kind == "select";
        length(
            f.options.len(),
            usize::from(select),
            MAX_OPTIONS,
            "options per field",
        )?;
        if !select && !f.options.is_empty() {
            return Err("Only select fields support options.".into());
        }
        let mut options = HashSet::new();
        for option in &mut f.options {
            name(option)?;
            if !options.insert(fold(option)) {
                return Err(duplicate("option"));
            }
        }
    }
    let mut view_ids = HashSet::new();
    names.clear();
    for v in &mut db.views {
        check_view(&db.fields, v)?;
        if !view_ids.insert(v.id.as_str()) {
            return Err(duplicate("view ID"));
        }
        if !names.insert(fold(&v.name)) {
            return Err(duplicate("view name"));
        }
    }
    let mut row_ids = HashSet::with_capacity(db.rows.len());
    for row in &db.rows {
        check_row(&db.fields, row)?;
        if !row_ids.insert(row.id.as_str()) {
            return Err(duplicate("record ID"));
        }
    }
    Ok(())
}

/// Apply one edit to a validated database. Existing IDs cannot be reassigned.
/// Replacing or deleting a row requires no scan of the other records.
pub fn change_row(db: &mut Database, index: usize, row: Option<Row>) -> Result<(), String> {
    if index > db.rows.len() || (row.is_none() && index == db.rows.len()) {
        return Err("Record no longer exists.".into());
    }
    if let Some(next) = row {
        check_row(&db.fields, &next)?;
        if index == db.rows.len() {
            length(index + 1, 0, MAX_ROWS, "rows per database")?;
            if db.rows.iter().any(|r| r.id == next.id) {
                return Err(duplicate("record ID"));
            }
            db.rows.push(next);
        } else {
            if db.rows[index].id != next.id {
                return Err("This record changed. Reopen it to edit.".into());
            }
            db.rows[index] = next;
        }
    } else {
        db.rows.remove(index);
    }
    Ok(())
}

pub fn drop_field(db: &mut Database, key: &str) -> Result<(), String> {
    if key == "title" {
        return Err("The name field is required.".into());
    }
    field(&db.fields, key)?;
    db.fields.retain(|f| f.id != key);
    for row in &mut db.rows {
        row.values.remove(key);
    }
    for v in &mut db.views {
        v.hidden.retain(|k| k != key);
        v.sort.retain(|s| s.field != key);
        v.filters.retain(|r| r.field != key);
        if v.group == key {
            v.group.clear();
        }
        if v.date == key {
            v.date.clear();
        }
    }
    Ok(())
}

#[cfg(test)]
#[path = "model_tests.rs"]
mod tests;
