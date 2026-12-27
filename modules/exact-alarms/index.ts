import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

type ExactAlarmsNative = {
  canScheduleExactAlarms(): boolean;
  openExactAlarmSettings(): void;
};

const native = Platform.OS === 'android' ? requireOptionalNativeModule<ExactAlarmsNative>('ExactAlarms') : null;

/** Whether timed reminders fire on the exact minute (always true on iOS and older Android). */
export function canScheduleExactAlarms(): boolean {
  try {
    return native ? native.canScheduleExactAlarms() : true;
  } catch {
    return true;
  }
}

/** Opens Android's "Alarms & reminders" setting for this app. */
export function openExactAlarmSettings() {
  native?.openExactAlarmSettings();
}
