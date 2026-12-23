use super::*;
use serde_json::json;

fn fixture() -> (Database, View) {
    let db = serde_json::from_value(json!({
        "id":"jobs","name":"Print jobs","views":[],
        "fields":[
            {"id":"title","name":"Job","type":"title","options":[]},
            {"id":"stage","name":"Stage","type":"select","options":["Open","Hold","Done"]},
            {"id":"price","name":"Price","type":"number","options":[]},
            {"id":"day","name":"Due","type":"date","options":[]},
            {"id":"sent","name":"Sent","type":"checkbox","options":[]},
            {"id":"owner","name":"Owner","type":"text","options":[]}
        ],
        "rows":[
            {"id":"a","values":{"title":"Job 10","stage":"Open","price":"0","day":"2028-02-29","sent":false,"owner":"Aina"}},
            {"id":"b","values":{"title":"Job 2","stage":"Done","price":"-2.5","sent":true,"owner":"Zoë"}},
            {"id":"c","values":{"title":"Job 1","stage":"Hold","price":"2e1","day":"2027-12-31","sent":true,"owner":"AINA"}},
            {"id":"d","values":{"title":"Job 3","price":"","owner":"Café"}},
            {"id":"e","values":{"title":"Job 5","price":"0.00"}}
        ]
    })).unwrap();
    let view = serde_json::from_value(json!({
        "id":"all","name":"All","type":"table","filters":[],"sort":[],"match":"all",
        "hidden":[],"group":"","date":""
    }))
    .unwrap();
    (db, view)
}

fn rule(field: &str, op: &str, value: &str) -> Filter {
    Filter {
        field: field.into(),
        op: op.into(),
        value: value.into(),
    }
}

fn sort(field: &str, direction: &str) -> Sort {
    Sort {
        field: field.into(),
        direction: direction.into(),
    }
}

#[test]
fn filters_preserve_missing_values_unicode_and_all_any() {
    let (db, mut v) = fixture();
    let mut index = Index::new(&db);
    assert_eq!(index.query(&db, &v, " cafe\u{301} "), [3]);
    assert_eq!(index.query(&db, &v, "AINa"), [0, 2]);
    assert!(index.query(&db, &v, "true").is_empty());
    assert!(index.query(&db, &v, "\0").is_empty());
    for (field, op, value, expected) in [
        ("owner", "starts", "ain", vec![0, 2]),
        ("owner", "ends", "OË", vec![1]),
        ("owner", "eq", "aina", vec![0, 2]),
        ("title", "contains", "B 1", vec![0, 2]),
        ("title", "notContains", "1", vec![1, 3, 4]),
        ("stage", "neq", "Done", vec![0, 2]),
        ("day", "lte", "2028-02-29", vec![0, 2]),
        ("day", "gt", "2027-12-31", vec![0]),
        ("price", "eq", "0", vec![0, 4]),
        ("price", "gte", "20", vec![2]),
        ("price", "lt", "0", vec![1]),
        ("price", "empty", "", vec![3]),
        ("sent", "unchecked", "", vec![0, 3, 4]),
        ("sent", "filled", "", vec![0, 1, 2]),
        ("sent", "checked", "", vec![1, 2]),
    ] {
        v.filters = vec![rule(field, op, value)];
        assert_eq!(index.query(&db, &v, ""), expected, "{field} {op}");
    }
    v.filters = vec![rule("sent", "unchecked", ""), rule("sent", "filled", "")];
    assert_eq!(index.query(&db, &v, ""), [0]);
    v.mode = "any".into();
    assert_eq!(index.query(&db, &v, ""), [0, 1, 2, 3, 4]);
    v.filters.clear();
    assert_eq!(index.query(&db, &v, "Zoë"), [1]);
}

#[test]
fn natural_order_handles_spaces_case_padding_and_long_numbers() {
    let mut values = [
        "JOB 00012",
        "Job 2",
        "job a",
        "Job",
        "job 12",
        "job  2",
        "job2",
        "job 123456789123456789123456789",
        "JOB 0",
        "job 00",
        "job 0002",
        "joba",
    ];
    values.sort_by(|a, b| natural(&fold(a), &fold(b)));
    assert_eq!(
        values,
        [
            "Job",
            "job  2",
            "JOB 0",
            "job 00",
            "Job 2",
            "job 0002",
            "JOB 00012",
            "job 12",
            "job 123456789123456789123456789",
            "job a",
            "job2",
            "joba"
        ]
    );
    assert!(TextKey::new("Job 001").simple);
    assert!(!TextKey::new("Job-001").simple);
    assert!(!TextKey::new("Café").simple);
    assert!(!TextKey::new(&"9".repeat(255)).simple);
}

#[test]
fn sorts_are_stable_typed_and_blank_last_in_either_direction() {
    let (db, mut v) = fixture();
    let mut index = Index::new(&db);
    for (field, direction, expected) in [
        ("title", "asc", [2, 1, 3, 4, 0]),
        ("price", "asc", [1, 0, 4, 2, 3]),
        ("price", "desc", [2, 0, 4, 1, 3]),
        ("stage", "asc", [0, 2, 1, 3, 4]),
        ("day", "desc", [0, 2, 1, 3, 4]),
        ("sent", "desc", [1, 2, 0, 3, 4]),
    ] {
        v.sort = vec![sort(field, direction)];
        assert_eq!(index.query(&db, &v, ""), expected, "{field} {direction}");
    }
    v.sort = vec![sort("price", "desc"), sort("title", "asc")];
    assert_eq!(index.query(&db, &v, ""), [2, 4, 0, 1, 3]);
    assert_eq!(index.query(&db, &v, "job 1"), [2, 0]);
}

#[test]
fn incremental_updates_agree_with_fresh_queries() {
    let (mut db, mut v) = fixture();
    v.sort = vec![sort("price", "asc"), sort("title", "desc")];
    v.filters = vec![rule("stage", "neq", "Done")];
    let mut index = Index::new(&db);
    let check = |db: &Database, idx: &mut Index| {
        for q in ["Job", "Aina", "Inserted", ""] {
            assert_eq!(idx.query(db, &v, q), Index::new(db).query(db, &v, q));
        }
    };
    check(&db, &mut index);
    db.rows[1].values.insert("stage".into(), json!("Open"));
    index.update(&db, 1, false);
    check(&db, &mut index);
    let addition = Row {
        id: "new".into(),
        values: serde_json::from_value(json!({"title":"Inserted","stage":"Hold","price":"0"}))
            .unwrap(),
    };
    db.rows.push(addition);
    index.update(&db, 5, false);
    check(&db, &mut index);
    db.rows.remove(2);
    index.update(&db, 2, true);
    check(&db, &mut index);
    db.rows[0].values.insert("price".into(), json!("-20"));
    index.update(&db, 0, false);
    db.rows[1].values.insert("stage".into(), json!("Done"));
    index.update(&db, 1, false);
    check(&db, &mut index);
}

#[test]
fn grouped_results_use_sorted_positions_and_missing_buckets() {
    let (db, mut v) = fixture();
    let order = [4, 3, 2, 1, 0];
    v.kind = "board".into();
    v.group = "stage".into();
    assert_eq!(buckets(&db, &v, &order)[""], [4, 3]);
    v.group = "sent".into();
    let checked = buckets(&db, &v, &order);
    assert_eq!(checked["true"], [2, 1]);
    assert_eq!(checked["false"], [4, 3, 0]);
    v.kind = "calendar".into();
    v.date = "day".into();
    let days = buckets(&db, &v, &order);
    assert_eq!(days["2028-02-29"], [0]);
    assert_eq!(days[""], [4, 3, 1]);
}

#[test]
fn csv_honors_visible_fields_order_and_formula_escaping() {
    let (mut db, mut v) = fixture();
    v.hidden = vec!["stage".into(), "day".into()];
    db.rows[1].values.insert("owner".into(), json!(" \t=1+2"));
    db.rows[0]
        .values
        .insert("owner".into(), json!("a,\"b\"\nc"));
    assert_eq!(
        csv(&db, &v, &[1, 0]),
        concat!(
            "\u{feff}\"Job\",\"Price\",\"Sent\",\"Owner\"\r\n",
            "\"Job 2\",\"-2.5\",\"true\",\"' \t=1+2\"\r\n",
            "\"Job 10\",\"0\",\"false\",\"a,\"\"b\"\"\nc\"\r\n"
        )
    );
}
