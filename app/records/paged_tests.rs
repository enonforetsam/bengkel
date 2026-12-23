use super::*;
use crate::model::{Filter, Sort};
use crate::query::Index;
use serde_json::json;

const P: &str = "11111111111111111111111111111111";
const D: &str = "22222222222222222222222222222222";
const S: &str = "33333333333333333333333333333333";
const C: &str = "44444444444444444444444444444444";
const T: &str = "55555555555555555555555555555555";

fn definition() -> Database {
    serde_json::from_value(json!({"name":"Orders","id":"a".repeat(32),"fields":[
       {"id":"title","name":"Name","type":"title","options":[]},
       {"id":P,"name":"Price","type":"number","options":[]},
       {"id":D,"name":"Due","type":"date","options":[]},
       {"id":S,"name":"State","type":"select","options":["Draft","In progress","Done"]},
       {"id":C,"name":"Paid","type":"checkbox","options":[]},
       {"id":T,"name":"Owner","type":"text","options":[]}],
       "rows":[],"views":[{"name":"Orders","id":"b".repeat(32),"type":"table","filters":[],"sort":[],"match":"all","hidden":[],"date":"","group":""}]})).unwrap()
}
fn row(i: usize) -> Value {
    json!({"id":format!("{i:032x}"),"values":{"title":format!("Order {i}"),P:(i%13).to_string(),D:format!("2026-12-{:02}",i%28+1),S:(["Draft","In progress","Done"][i%3]),C:i%2==0,T:(["Zoë","Café","Yusof","Unicode\u{0}inside"][i%4])}})
}
fn rows(a: usize, b: usize) -> Vec<u8> {
    encode(&(a..b).map(row).collect::<Vec<_>>()).unwrap()
}
fn send(t: &mut Table, op: u32, value: Value) -> Result<Value> {
    decode(&t.run(op, 0, &encode(&value)?)?)
}
fn query(t: &mut Table, v: &View, s: &str) -> Result<Value> {
    send(
        t,
        23,
        json!({"op":"query","view":v,"search":s,"month":"2026-12","day":"2026-12-01","limit":2}),
    )
}

#[test]
fn paged_and_inline_indexes_agree_on_search_filter_sort_and_blanks() -> Result<()> {
    let mut db = definition();
    let mut data: Vec<_> = (1..380).map(row).collect();
    data.push(json!({"id":format!("{:032x}",381),"values":{"title":"Order 0001",P:""}}));
    let mut t = Table::new(db.clone())?;
    let bytes = encode(&data)?;
    t.run(21, 0, &bytes)?;
    db.rows = decode(&bytes)?;
    let mut idx = Index::new(&db);
    for (field, op, value, search) in [
        (T, "filled", "", " cafe\u{301} "),
        (T, "starts", "Zo", ""),
        (T, "notContains", "A", ""),
        (C, "checked", "", ""),
        (D, "gt", "2026-12-14", ""),
        (P, "empty", "", ""),
        (P, "lte", "4", "OrDeR 1"),
        (S, "neq", "Done", ""),
        (C, "unchecked", "", ""),
        (C, "unchecked", "", "e\0ins"),
        (C, "unchecked", "", "\u{2}"),
        (C, "unchecked", "", "1\0d"),
        (C, "filled", "", "7"),
        (C, "filled", "", "O"),
    ] {
        let mut v = db.views[0].clone();
        v.filters.push(Filter {
            field: field.into(),
            op: op.into(),
            value: value.into(),
        });
        v.sort.push(Sort {
            field: P.into(),
            direction: "desc".into(),
        });
        v.sort.push(Sort {
            field: "title".into(),
            direction: "asc".into(),
        });
        for mode in ["all", "any"] {
            v.mode = mode.into();
            let expected = idx.query(&db, &v, search);
            let result = send(
                &mut t,
                23,
                json!({"op":"export","view":v,"search":search,"limit":BATCH}),
            )?;
            assert_eq!(result["rows"], json!(expected), "{field} {op} {search}");
            v.filters.push(Filter {
                field: P.into(),
                op: "eq".into(),
                value: "0".into(),
            });
        }
    }
    Ok(())
}

#[test]
fn stable_slots_edits_repack_and_reopen_across_boundaries() -> Result<()> {
    let db = definition();
    let v = &db.views[0];
    let mut t = Table::new(db.clone())?;
    let first = t.run(21, 0, &rows(0, 127))?;
    t.run(21, 0, &rows(127, 176))?;
    let mut revised = row(128);
    revised["values"]["title"] = json!("A long, rewritten record. 新版");
    assert_eq!(
        send(
            &mut t,
            24,
            json!({"op":"update","id":revised["id"],"row":revised})
        )?["slot"],
        128
    );
    assert_eq!(
        send(&mut t, 24, json!({"op":"delete","id":row(127)["id"]}))?["slot"],
        127
    );
    assert_eq!(
        send(
            &mut t,
            24,
            json!({"op":"insert","id":row(176)["id"],"row":row(176)})
        )?["slot"],
        176
    );
    let tail = t.run(25, 0, &encode(&json!({"start":127,"length":50}))?)?;
    let mut restored = Table::new(db.clone())?;
    restored.run(22, 0, &first)?;
    restored.run(22, 127, &tail)?;
    assert_eq!(
        send(&mut restored, 26, Value::Null)?,
        json!({"slots":177,"count":176})
    );
    assert_eq!(
        query(&mut restored, v, "written record. 新版")?["rows"],
        json!([128])
    );
    assert_eq!(query(&mut restored, v, "order 127")?["count"], 0);
    assert_eq!(query(&mut restored, v, "order 129")?["rows"], json!([129]));
    let out = send(&mut restored, 23, json!({"op":"query","view":v,"page":3}))?;
    assert_eq!(out["rows"][7], 128);
    let out = send(
        &mut restored,
        23,
        json!({"op":"query","view":v,"page":99999}),
    )?;
    assert_eq!(out["page"], 4);
    assert_eq!(out["rows"][15], 176);
    Ok(())
}

#[test]
fn indexeddb_rejects_corruption_duplicates_and_partial_batches() -> Result<()> {
    let db = definition();
    let mut t = Table::new(db.clone())?;
    let packed = t.run(21, 0, &rows(0, 3))?;
    let mut restored = Table::new(db)?;
    for cut in 0..packed.len() {
        assert!(restored.run(22, 0, &packed[..cut]).is_err());
    }
    assert!(restored.run(22, 1, &packed).is_err());
    let mut damaged = packed.clone();
    damaged[32 + 16..32 + 20].copy_from_slice(&u32::MAX.to_le_bytes());
    assert!(restored.run(22, 0, &damaged).is_err());
    let mut changed = packed.clone();
    changed[32 + 16 + 4 * 6] = 0xff;
    assert!(restored.run(22, 0, &changed).is_err());
    restored.run(22, 0, &packed)?;
    assert!(restored
        .run(21, 0, &encode(&json!([row(4), row(1)]))?)
        .is_err());
    assert!(send(
        &mut restored,
        24,
        json!({"op":"insert","id":row(1)["id"],"row":row(1)})
    )
    .is_err());
    assert!(send(
        &mut restored,
        24,
        json!({"op":"update","id":row(1)["id"],"row":row(2)})
    )
    .is_err());
    assert!(send(&mut restored, 24, json!({"op":"delete","id":row(7)["id"]})).is_err());
    assert_eq!(
        send(&mut restored, 26, Value::Null)?,
        json!({"slots":3,"count":3})
    );
    assert_eq!(
        restored.run(25, 0, &encode(&json!({"start":0,"length":3}))?)?,
        packed
    );
    Ok(())
}

#[test]
fn cold_hints_follow_uneven_chunks_and_repacked_edits() -> Result<()> {
    let mut t = Table::new(definition())?;
    let mut packed = Vec::new();
    for (a, b) in [(0, 127), (127, 380), (380, 524)] {
        let bytes = t.run(21, 0, &rows(a, b))?;
        assert!(summary(&bytes, a + 1).is_err());
        packed.extend(summary(&bytes, a)?);
    }
    let probe = |s: &str, packed: &[u8]| {
        let mut q = Vec::new();
        put(&mut q, s.len());
        q.extend_from_slice(s.as_bytes());
        q.extend_from_slice(packed);
        candidates(&q)
    };
    assert_eq!(packed.len(), 5 * SUMMARY);
    assert!(probe(" ORDER 333 ", &packed).unwrap().contains(&255));
    assert!(probe("cafe\u{0301}", &packed).unwrap().contains(&0));
    assert!(probe("no", &packed).is_none());
    assert!(probe("Order 333", &packed[1..]).is_none());
    let mut revised = row(519);
    revised["values"]["title"] = json!("改訂された注文");
    send(
        &mut t,
        24,
        json!({"op":"update","id":revised["id"],"row":revised}),
    )?;
    send(&mut t, 24, json!({"op":"delete","id":row(380)["id"]}))?;
    let tail = t.run(25, 0, &encode(&json!({"start":380,"length":144}))?)?;
    packed[3 * SUMMARY..].copy_from_slice(&summary(&tail, 380)?);
    assert!(probe("された注文", &packed).unwrap().contains(&508));
    packed[SUMMARY + 5] ^= 1;
    assert!(probe("Order 333", &packed).is_none());
    Ok(())
}

#[test]
fn groups_report_full_counts_but_page_only_visible_cards() -> Result<()> {
    let db = definition();
    let mut table = Table::new(db.clone())?;
    table.run(21, 0, &rows(0, 420))?;
    let mut v = db.views[0].clone();
    v.kind = "board".into();
    v.group = S.into();
    let result = query(&mut table, &v, "")?;
    assert_eq!(
        result["groups"]["In progress"],
        json!({"rows":[1,4],"count":140})
    );
    v.group = C.into();
    assert_eq!(
        query(&mut table, &v, "")?["groups"]["true"],
        json!({"rows":[0,2],"count":210})
    );
    v.kind = "calendar".into();
    v.group.clear();
    v.date = D.into();
    let result = query(&mut table, &v, "")?;
    assert_eq!(
        result["groups"]["2026-12-01"],
        json!({"count":15,"rows":[0,28]})
    );
    assert_eq!(
        result["groups"]["2026-12-02"],
        json!({"count":15,"rows":[]})
    );
    let result = send(
        &mut table,
        23,
        json!({"op":"export","view":v,"page":2,"limit":100}),
    )?;
    assert_eq!(result["rows"][0], 200);
    Ok(())
}
