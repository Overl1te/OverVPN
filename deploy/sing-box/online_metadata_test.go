package trafficontrol

import (
    "encoding/json"
    "sync/atomic"
    "testing"

    "github.com/sagernet/sing-box/adapter"
)

func TestOnlineMetadataIncludesAuthenticatedUserAndInbound(t *testing.T) {
    tracker := TrackerMetadata{
        Metadata: adapter.InboundContext{User: "user-id", Inbound: "vpn-in", InboundType: "vless"},
        Upload: new(atomic.Int64), Download: new(atomic.Int64),
    }
    encoded, err := tracker.MarshalJSON()
    if err != nil { t.Fatal(err) }
    var result struct { Metadata struct { User string `json:"user"`; Inbound string `json:"inbound"`; Type string `json:"type"` } `json:"metadata"` }
    if err := json.Unmarshal(encoded, &result); err != nil { t.Fatal(err) }
    if result.Metadata.User != "user-id" || result.Metadata.Inbound != "vpn-in" || result.Metadata.Type != "vless/vpn-in" {
        t.Fatalf("unexpected metadata: %+v", result.Metadata)
    }
}
