use flowscripter_example_wasm_component_plugin::ChecksumStore;

#[test]
fn store_keeps_names_and_checksums_in_insertion_order() {
    let mut store = ChecksumStore::new();
    assert!(store.is_empty());

    assert_eq!(0xCBF4_3926, store.add("check".to_string(), b"123456789"));
    assert_eq!(0, store.add("empty".to_string(), b""));

    assert!(!store.is_empty());
    assert_eq!(2, store.len());
    assert_eq!("check", store.name(0));
    assert_eq!(0xCBF4_3926, store.checksum(0));
    assert_eq!("empty", store.name(1));
    assert_eq!(0, store.checksum(1));
}
