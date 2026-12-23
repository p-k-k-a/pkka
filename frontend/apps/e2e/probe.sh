D="--device emulator-5554"; mkdir -p e2e-output/probe
adb shell dumpsys package com.android.chrome | grep -m1 versionName
for n in $(seq 1 30); do
  L=e2e-output/probe/$n.log
  if argent e2e run mobile/auth/sign-in-wrong-password.yaml $D > $L 2>&1; then echo "$n ok"; continue; fi
  echo "$n BAD $(grep -m1 ✗ $L)"
  for r in 1 2; do
    if argent e2e run mobile/.fragments/probe.yaml $D > $L.reload$r 2>&1; then echo "   $n reload$r HELPED"; break; else echo "   $n reload$r no: $(grep -m1 ✗ $L.reload$r)"; fi
  done
done
