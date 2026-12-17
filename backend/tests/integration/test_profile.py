def test_shared_profile_rejects_stale_writes(client):
    api, _ = client
    url = "/api/profile"
    assert api.get(url).json() == {"revision": 0, "values": {}}
    values = {"investor-quantities": '{"a":3}'}
    assert api.put(url, json={"revision": 0, "values": values}).json() == {
        "revision": 1
    }
    assert api.put(url, json={"revision": 0, "values": {}}).status_code == 409
    assert api.get(url).json() == {"revision": 1, "values": values}
