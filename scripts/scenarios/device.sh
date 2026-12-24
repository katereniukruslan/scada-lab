# Device-side scenarios (week 1): the simulator and a third-party Modbus client (mbpoll).
# Sourced by scripts/scenarios.sh; each function is one card from docs/lab/scenarios.md.

s01() {
    head1 "S-01. Where the number comes from"
    predict "Which function code, address and quantity go into the request?" \
            "Will mbpoll show the same power as the simulator log?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 2 -t 4:hex -1 localhost
    sleep 2.2
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    unwatch_sim
    expected "Power 1965.12 in mbpoll, 1965.1 kW in the log (float32 vs one decimal in the log)" \
             "Raw registers 0x44F5 0xA3E3 — the float32 of 1965.121, high word first" \
             "Heartbeat in mbpoll equals the last heartbeat in the log" \
             "On the wire: function 03, address 0, quantity 2 (see the capture in docs/research/modbus/captures/)"
}

s02() {
    head1 "S-02. Lost communication (week 1 part: the device side)"
    predict "What does the client get while the simulator is down: a timeout, an error, zeros?" \
            "What will the heartbeat be after the restart?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    note "Stopping the simulator (like a power loss)..."
    stop_sim
    sleep 0.3   # let the shutdown lines reach the screen
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    note "Starting it again..."
    start_sim --Simulator:Wind:StdDevMs=0
    client -m tcp -p $PORT -a 1 -r 10 -c 1 -t 4 -1 localhost
    unwatch_sim
    expected "While down: 'Connection refused' at once — no data and no zeros" \
             "After the restart the heartbeat starts again from 0: a restart counts as a change, not as a hang" \
             "The SCADA side (Bad within 5 s, last value kept) comes in week 2"
}

s04() {
    head1 "S-04. A wrong address"
    predict "Will the client get an error or a plausible number?" \
            "Why does it matter that the device answers with an exception and not with zeros?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 101 -c 2 -t 4:hex -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 10 -t 4:hex -1 localhost
    unwatch_sim
    expected "Address 100: 'Illegal data address' (exception 02)" \
             "Registers 0–9 in one read: also exception 02 — the read crosses the gap HR 4–8" \
             "The simulator log does not change: the request never reaches the model"
}

s05() {
    head1 "S-05. Wrong word order"
    predict "Will there be an error? What will the number look like without -B?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:float -B -1 localhost
    unwatch_sim
    expected "Without -B (CDAB): no error, -2.46406e-17 — almost zero, which looks like a calm, not like an error" \
             "With -B (ABCD): 1965.12 — the protocol does not carry the word order, only the register map does"
}

s06() {
    head1 "S-06. A wrong Unit ID looks like a lost link"
    predict "Will the client see 'wrong unit' or something else?" \
            "How would you tell this from a cut cable?"
    watch_sim
    client -m tcp -p $PORT -a 0 -r 1 -c 1 -t 4:hex -1 localhost
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 4:hex -1 localhost
    unwatch_sim
    expected "Unit 0: about 1 s of silence, then 'Connection timed out' — no answer at all" \
             "Unit 1: values — the connection itself is fine" \
             "Difference from a stopped device: TCP connects ('refused' would mean nothing listens)"
}

extra_readonly() {
    head1 "Extra. The device is read-only"
    predict "What happens on a write (function 06) or on a read of input registers (function 04)?"
    watch_sim
    client -m tcp -p $PORT -a 1 -r 1 -t 4 localhost 1234
    client -m tcp -p $PORT -a 1 -r 1 -c 1 -t 3 -1 localhost
    unwatch_sim
    expected "Both: 'Illegal function' (exception 01); the registers keep the model's values"
}

ALL=(S-01 S-02 S-04 S-05 S-06 EXTRA)
declare -A RUN=([S-01]=s01 [S-02]=s02 [S-04]=s04 [S-05]=s05 [S-06]=s06 [EXTRA]=extra_readonly)
