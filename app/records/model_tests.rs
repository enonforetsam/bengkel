use super::*;
use serde_json::json;

const STAGE: &str = "00000000000000000000000000000001";
const DATE: &str = "00000000000000000000000000000002";

fn fixture() -> Database {
    serde_json::from_value(json!({
        "id":"a".repeat(32), "name":"  Jobs \u{feff}",
        "fields":[
            {"id":"title","name":"Job","type":"title","options":[]},
            {"id":STAGE,"name":"Stage","type":"select","options":["Proof","Done"]},
            {"id":DATE,"name":"Deadline","type":"date","options":[]}
        ],
        "rows":[{"id":"1".repeat(32),"values":{"title":"Handbills",(STAGE):"Proof",(DATE):"2028-02-29"}}],
        "views":[
            {"id":"b".repeat(32),"name":"In progress","type":"board","group":STAGE,"date":"",
             "match":"all","hidden":[STAGE],"sort":[{"field":STAGE,"direction":"asc"}],
             "filters":[{"field":STAGE,"op":"neq","value":"Done"}]},
            {"id":"c".repeat(32),"name":"Calendar","type":"calendar","group":"","date":DATE,
             "match":"any","hidden":[],"sort":[],"filters":[]}
        ]
    })).unwrap()
}

#[test]
fn json_shape_is_strict_and_matches_legacy_backups() {
    let mut db = fixture();
    validate(&mut db).unwrap();
    assert_eq!(db.name, "Jobs");
    let raw = serde_json::to_string(&db).unwrap();
    assert!(raw.contains(r#""match":"all""#));
    assert!(raw.contains(r#""type":"select""#));
    assert_eq!(serde_json::from_str::<Database>(&raw).unwrap(), db);

    let mut extra = serde_json::to_value(&db).unwrap();
    extra["rows"][0]["metadata"] = json!(true);
    assert!(serde_json::from_value::<Database>(extra).is_err());
    let positional = json!([db.rows[0].id, db.rows[0].values]);
    assert!(serde_json::from_value::<Row>(positional).is_err());
    assert!(serde_json::from_value::<Filter>(json!({
        "field": "title", "op": "contains", "value": 42
    }))
    .is_err());
}

#[test]
fn unicode_lengths_and_unique_names_match_the_editor() {
    assert_eq!(fold("CAFE\u{301}"), fold("Café"));
    assert_eq!(trim("\u{feff} 😀 \u{a0}"), "😀");
    let mut db = fixture();
    db.name = "😃".repeat(40);
    validate(&mut db).unwrap();
    db.name.push('!');
    assert!(validate(&mut db).is_err());
    for bad in [" ", "\u{feff}", "Ask\u{202e}now", "Task\n"] {
        db.name = bad.into();
        assert!(validate(&mut db).is_err());
    }
    let mut db = fixture();
    db.fields[1].options = vec!["Cafe\u{301}".into(), " CAFÉ ".into()];
    assert!(validate(&mut db).is_err());
    let mut db = fixture();
    db.fields[2].name = " JOB ".into();
    assert!(validate(&mut db).is_err());
}

#[test]
fn scalar_rules_keep_numbers_exact_and_accept_only_real_dates_and_web_links() {
    for s in ["1000-01-01", "2000-02-29", "2028-02-29", "9999-12-31"] {
        assert!(date(s));
    }
    for s in [
        "0000-01-01",
        "0999-01-01",
        "2020-00-12",
        "2100-02-29",
        "2028-02-30",
        "2026-11-31",
        "2028-12-0",
        "2026-01-00",
        "2026-02-AB",
    ] {
        assert!(!date(s));
    }
    let mut db = fixture();
    let extra = "e".repeat(32);
    db.fields.push(Field {
        id: extra.clone(),
        name: "Cost".into(),
        kind: "number".into(),
        options: vec![],
    });
    for n in ["", "+123", "-.125", "4.", "0.25e+8", "9007199254740993"] {
        db.rows[0].values.insert(extra.clone(), json!(n));
        validate(&mut db).unwrap();
        assert_eq!(db.rows[0].values[&extra], json!(n));
    }
    for n in ["Infinity", "0x20", "NaN", "1e9999", " 1", "2 3", "12_000"] {
        db.rows[0].values.insert(extra.clone(), json!(n));
        assert!(validate(&mut db).is_err());
    }
    assert!(web_address("https://example.test/p?q=2"));
    assert!(web_address("HTTP://example.org/"));
    for bad in [
        "javascript:alert(1)",
        "http://",
        "https://bad url",
        "mailto:a@b.com",
        "https://:0",
    ] {
        assert!(!web_address(bad));
    }
}

#[test]
fn saved_view_rules_and_bindings_are_checked() {
    let mut db = fixture();
    validate(&mut db).unwrap();
    let mut view = db.views[0].clone();
    view.filters[0].op = "contains".into();
    assert!(validate_view(&db, &mut view).is_err());
    view.filters[0].op = "empty".into();
    assert!(validate_view(&db, &mut view).is_err());
    view.filters[0].value.clear();
    validate_view(&db, &mut view).unwrap();
    view.group = DATE.into();
    assert!(validate_view(&db, &mut view).is_err());
    let mut view = db.views[0].clone();
    view.sort.push(view.sort[0].clone());
    assert!(validate_view(&db, &mut view).is_err());
    let mut view = db.views[0].clone();
    view.hidden.push("title".into());
    assert!(validate_view(&db, &mut view).is_err());
    db.fields[1].options.pop();
    assert!(validate(&mut db).is_err(), "filter uses the removed option");
}

#[test]
fn rejected_edits_are_atomic_and_drop_field_cleans_every_view_and_row() {
    let mut db = fixture();
    validate(&mut db).unwrap();
    let before = db.clone();
    let first = db.rows[0].clone();
    assert!(change_row(&mut db, 1, Some(first.clone())).is_err());
    assert!(change_row(&mut db, 1, None).is_err());
    for (key, invalid) in [
        ("title", json!(" ")),
        ("title", json!(false)),
        (STAGE, json!("New")),
        ("__proto__", json!({})),
        (DATE, json!(null)),
    ] {
        let mut next = first.clone();
        next.values.insert(key.into(), invalid);
        assert!(change_row(&mut db, 0, Some(next)).is_err());
    }
    let mut second = first.clone();
    second.id = "2".repeat(32);
    assert!(change_row(&mut db, 0, Some(second.clone())).is_err());
    assert!(drop_field(&mut db, "title").is_err());
    assert_eq!(db, before);

    change_row(&mut db, 1, Some(second.clone())).unwrap();
    second.values.insert("title".into(), json!("Posters"));
    change_row(&mut db, 1, Some(second.clone())).unwrap();
    assert_eq!(db.rows[1], second);
    drop_field(&mut db, STAGE).unwrap();
    drop_field(&mut db, DATE).unwrap();
    validate(&mut db).unwrap();
    for v in &db.views {
        assert!(v.group.is_empty() && v.date.is_empty());
        assert!(v.filters.is_empty() && v.sort.is_empty() && v.hidden.is_empty());
    }
    assert!(db.rows.iter().all(|r| r.values.len() == 1));
    change_row(&mut db, 0, None).unwrap();
    assert_eq!(db.rows[0].values["title"], "Posters");
}

#[test]
fn fifty_thousand_records_preserve_order_and_enforce_the_limit() {
    let mut db = fixture();
    db.fields.push(Field {
        id: "f".repeat(32),
        name: "Approved".into(),
        kind: "checkbox".into(),
        options: vec![],
    });
    db.rows = (0..MAX_ROWS)
        .map(|i| Row {
            id: format!("{i:032x}"),
            values: HashMap::from([
                ("title".into(), json!(format!("Job {i}"))),
                ("f".repeat(32), json!(i % 2 == 0)),
            ]),
        })
        .collect();
    validate(&mut db).unwrap();
    let mut last = db.rows[MAX_ROWS - 1].clone();
    last.values.insert("f".repeat(32), json!("false"));
    assert!(change_row(&mut db, MAX_ROWS - 1, Some(last.clone())).is_err());
    last.values.insert("f".repeat(32), json!(true));
    change_row(&mut db, MAX_ROWS - 1, Some(last.clone())).unwrap();
    last.id = "e".repeat(32);
    assert!(change_row(&mut db, MAX_ROWS, Some(last)).is_err());
    assert_eq!(db.rows.len(), MAX_ROWS);
    assert_eq!(db.rows[0].values["title"], "Job 0");
    assert_eq!(db.rows[MAX_ROWS - 1].values["title"], "Job 49999");
}
