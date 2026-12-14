# SCADA-side scenarios (week 2): the simulator and the SCADA server, seen through data quality (ADR-0002).
# Sourced by scripts/scenarios.sh; each function is one card from docs/lab/scenarios.md.

scada_s01() {
    head1 "S-01 (SCADA). Where the number comes from"
    predict "What does the SCADA log show before the first poll, and after it?" \
            "Which value and quality will the tag have?"
    watch_sim
    start_scada
    sleep 3
    stop_scada
    unwatch_sim
    expected "First 'quality Bad → Good (None), 1026.46 kW': before the first poll the tag is Bad, NoDataYet (A1)" \
             "Then once a second 'WTG01.ActivePower = 1026.46 kW, Good' — the same number as [sim] and mbpoll"
}

scada_s02() {
    head1 "S-02 (SCADA). Lost communication"
    predict "How many more seconds of Good after the simulator stops? Which value stays?" \
            "What happens when the simulator is back — does the SCADA need a restart?"
    watch_sim
    start_scada
    sleep 2
    note "Stopping the simulator..."
    stop_sim
    sleep 6
    note "Starting the simulator again..."
    start_sim --Simulator:Wind:StdDevMs=0
    sleep 3
    stop_scada
    unwatch_sim
    expected "About 3 s more of Good with the old value (one lost reply is not a lost link, D1)" \
             "Then 'Good → Bad (CommFailure)', the value 1026.46 kW and its time stay — never a zero (A5, I5)" \
             "After the restart 'Bad → Good' by itself: the adapter reconnects (A7)"
}

scada_s03() {
    head1 "S-03 (SCADA). The device hangs"
    predict "The simulator logic freezes after 5 s, but its Modbus server keeps answering." \
            "Can the SCADA tell this from a healthy device by the power value alone? What does it use?"
    stop_sim
    start_sim --Simulator:Wind:StdDevMs=0 --Simulator:Faults:FreezeAfter=00:00:05
    watch_sim
    start_scada
    sleep 10
    stop_scada
    unwatch_sim
    stop_sim
    start_sim --Simulator:Wind:StdDevMs=0
    expected "[sim]: 'Fault injected: controller logic frozen' — the registers stop changing" \
             "[scada]: three polls later 'Good → Uncertain (DeviceStale)': the heartbeat stopped (B4)" \
             "The value itself looks fine — only the heartbeat reveals the hang; the time keeps moving (D3: Modbus has no measurement time)"
}

scada_s04() {
    head1 "S-04 (SCADA). A wrong address in the configuration"
    predict "The tag is configured at address 100. Will the operator see an error or a plausible number?"
    watch_sim
    start_scada --Acquisition:Modbus:Devices:0:Tags:0:Address=100
    sleep 3
    stop_scada
    unwatch_sim
    expected "'Bad (ConfigError)' at once, 'no data' — exception 02 is not a lost link and needs no 3 s wait (D2, A9)"
}

scada_s05() {
    head1 "S-05 (SCADA). Wrong word order"
    predict "The tag is configured with WordOrder LowWordFirst. Which quality will the SCADA show?"
    watch_sim
    start_scada --Acquisition:Modbus:Devices:0:Tags:0:WordOrder=LowWordFirst
    sleep 3
    stop_scada
    unwatch_sim
    expected "'1210204160 kW, Good' — data quality is about the link, not about the meaning of the number" \
             "A wrong word order is caught by commissioning against the device manual, later by range limits on the tag"
}

scada_s06() {
    head1 "S-06 (SCADA). A wrong Unit ID looks like a lost link"
    predict "The device is configured with Unit ID 0. What will the SCADA report?"
    watch_sim
    start_scada --Acquisition:Modbus:Devices:0:UnitId=0
    sleep 4
    stop_scada
    unwatch_sim
    expected "'Bad (CommFailure)', 'no data' — the same as a cut cable (A10)" \
             "No error says 'wrong unit': the device simply does not answer"
}

ALL_SCADA=(S-01 S-02 S-03 S-04 S-05 S-06)
declare -A RUN_SCADA=([S-01]=scada_s01 [S-02]=scada_s02 [S-03]=scada_s03 [S-04]=scada_s04 [S-05]=scada_s05 [S-06]=scada_s06)
