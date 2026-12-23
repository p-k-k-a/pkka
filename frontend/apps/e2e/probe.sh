D="--udid emulator-5554"; mkdir -p e2e-output/probe; cd e2e-output/probe
see() { argent run describe $D > $1.json 2>&1; echo "   $1: kc-login=$(grep -c 'kc-login' $1.json) WebView=$(grep -c WebView $1.json) url_bar=$(grep -c url_bar $1.json) bytes=$(wc -c < $1.json)"; }
adb shell dumpsys package com.android.chrome | grep -m1 versionName
bad=0
for n in $(seq 1 30); do
  if (cd ../..; argent e2e run mobile/.fragments/probe.yaml --device emulator-5554) > $n.log 2>&1; then echo "$n ok"; continue; fi
  echo "$n BAD $(grep -m1 ✗ $n.log)"; bad=$((bad+1)); see $n-a-now
  adb shell dumpsys accessibility > $n-accessibility.txt
  case $((bad % 3)) in
    1) adb shell input swipe 500 1500 500 1200 200; sleep 3; see $n-b-swiped;;
    2) adb shell input keyevent KEYCODE_APP_SWITCH; sleep 2; adb shell input keyevent KEYCODE_APP_SWITCH; sleep 3; see $n-b-switched;;
    0) adb shell am force-stop com.argent.androiddevtools; sleep 3; see $n-b-helper-restarted;;
  esac
  [ $bad -ge 6 ] && break
done
