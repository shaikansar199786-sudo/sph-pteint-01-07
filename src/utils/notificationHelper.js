import { Platform, Linking, NativeModules } from 'react-native';
import Constants from 'expo-constants';

let ExpoNotifications = null;
try {
  // Expo SDK 53+ removed expo-notifications from Expo Go. We must check if the native module exists
  // before requiring the library, otherwise it will crash looking for NativeModules.
  if (NativeModules.ExpoTopicSubscriptionModule || NativeModules.ExpoPushTokenManager) {
    ExpoNotifications = require('expo-notifications');
  } else {
    console.log('[notificationHelper] Native modules for expo-notifications not found. Skipping.');
  }
} catch (e) {
  console.log('[notificationHelper] Skipped loading expo-notifications');
}

export const AndroidImportance = ExpoNotifications?.AndroidImportance || {
  UNKNOWN: 0,
  UNSPECIFIED: -1000,
  NONE: 0,
  MIN: 1,
  LOW: 2,
  DEFAULT: 3,
  HIGH: 4,
  MAX: 5,
};
export const AndroidNotificationPriority = ExpoNotifications?.AndroidNotificationPriority || {
  MIN: 'min',
  LOW: 'low',
  DEFAULT: 'default',
  HIGH: 'high',
  MAX: 'max',
};

export const Notifications = ExpoNotifications || {
  setNotificationHandler: () => {},
  getPermissionsAsync: async () => ({ status: 'granted' }),
  requestPermissionsAsync: async () => ({ status: 'granted' }),
  getExpoPushTokenAsync: async () => ({ data: null }),
  scheduleNotificationAsync: async () => {},
  setNotificationChannelAsync: async () => {},
};

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
    }),
  });
} catch (error) {
  console.error('[notificationHelper] Failed to set notification handler:', error);
}

// ─── ANDROID CHANNELS ──────────────────────────────────────────────────────────
async function setupNotificationChannels() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('booking_v2', {
      name: 'Appointment Bookings',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#0ea5e9',
    });
    await Notifications.setNotificationChannelAsync('payment_v2', {
      name: 'Payments',
      importance: AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#10b981',
    });
    await Notifications.setNotificationChannelAsync('reminder_v2', {
      name: 'Appointment Reminders',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#f59e0b',
    });
    await Notifications.setNotificationChannelAsync('diet_v2', {
      name: 'Diet & Nutrition Plan',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#ec4899',
    });
  } catch (e) {
    console.warn('[notificationHelper] Channel setup error:', e);
  }
}

// ─── PERMISSIONS ───────────────────────────────────────────────────────────────
export async function registerForPushNotificationsAsync() {
  if (Platform.OS === 'web') return null;
  try {
    await setupNotificationChannels();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }
    if (finalStatus !== 'granted') {
      console.log('[notificationHelper] Permission not granted');
      try {
        const { Alert } = require('react-native');
        Alert.alert(
          'Notifications Required',
          'Please enable notifications for Spiritual Homeopathy in your system settings to receive reminders and booking updates.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() }
          ]
        );
      } catch (err) { }
      return null;
    }

    const projectId =
      Constants?.expoConfig?.extra?.eas?.projectId ??
      Constants?.easConfig?.projectId;

    if (!projectId) {
      console.warn('[notificationHelper] Project ID not found in expoConfig');
      return null;
    }

    // Expo SDK 53+ removed remote push notifications from Expo Go
    // We must skip fetching the token if running inside Expo Go to prevent a crash
    if (Constants.appOwnership === 'expo' || Constants.executionEnvironment === 'storeClient') {
      console.log('[notificationHelper] Running in Expo Go, skipping remote push token fetch');
      return null;
    }

    const tokenData = await Notifications.getExpoPushTokenAsync({ projectId });
    return tokenData.data;
  } catch (error) {
    // If running in Expo Go SDK 53+, this specific error is thrown. We can safely ignore it.
    if (error?.message?.includes('Expo Go')) {
      console.log('[notificationHelper] Running in Expo Go, skipping remote push token fetch.');
      return null;
    }
    console.log('[notificationHelper] Permission/token fetch error:', error?.message || error);
    return null;
  }
}

// ─── INTERNAL FIRE HELPER ──────────────────────────────────────────────────────
async function fire(title, body, channelId = 'booking_v2', data = {}) {
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        priority: AndroidNotificationPriority.MAX,
        data,
        ...(Platform.OS === 'android' ? { channelId } : {}),
      },
      trigger: { type: 'timeInterval', seconds: 1 },
    });
  } catch (e) {
    console.warn('[notificationHelper] fire error:', e);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// PATIENT APP NOTIFICATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 1. BOOKING CONFIRMED — fired when patient books appointment via app
 */
export async function scheduleBookingSuccessNotification(doctorName, dateString, timeSlot) {
  await fire(
    '🎉 Appointment Booked!',
    `Your consultation with Dr. ${doctorName} is confirmed for ${dateString} at ${timeSlot}.`,
    'booking_v2',
    { type: 'booking_confirmed' }
  );
}

/**
 * 2. APPOINTMENT REMINDER — scheduled 1 hour before appointment
 */
export async function scheduleAppointmentReminder(doctorName, dateString, timeSlot) {
  try {
    const timeRegex = /(\d+):(\d+)\s*(AM|PM)/i;
    const match = timeSlot.match(timeRegex);
    if (!match) return;

    let [_, hoursStr, minutesStr, ampm] = match;
    let hours = parseInt(hoursStr);
    const minutes = parseInt(minutesStr);

    if (ampm.toUpperCase() === 'PM' && hours < 12) hours += 12;
    else if (ampm.toUpperCase() === 'AM' && hours === 12) hours = 0;

    const appointmentDate = new Date(dateString);
    appointmentDate.setHours(hours, minutes, 0, 0);
    const reminderTime = new Date(appointmentDate.getTime() - 1 * 60 * 60 * 1000);
    const now = new Date();

    const secondsLeft = reminderTime > now
      ? Math.max(1, Math.floor((reminderTime.getTime() - Date.now()) / 1000))
      : Math.max(5, Math.floor((new Date(now.getTime() + 5 * 60 * 1000).getTime() - Date.now()) / 1000));

    await Notifications.scheduleNotificationAsync({
      content: {
        title: '⏰ Appointment Reminder',
        body: `You have a consultation with Dr. ${doctorName} ${reminderTime > now ? 'in 1 hour' : 'soon'} at ${timeSlot}.`,
        sound: true,
        priority: AndroidNotificationPriority.HIGH,
        ...(Platform.OS === 'android' ? { channelId: 'reminder_v2' } : {}),
      },
      trigger: {
        type: 'timeInterval',
        seconds: secondsLeft,
        ...(Platform.OS === 'android' ? { channelId: 'reminder_v2' } : {}),
      },
    });
  } catch (error) {
    console.error('[notificationHelper] Reminder error:', error);
  }
}

/**
 * 3. PAYMENT REQUESTED — fired when receptionist sends fee request to patient
 */
export async function schedulePaymentRequestNotification(doctorName, amount) {
  await fire(
    '💳 Payment Required',
    `₹${amount} consultation fee requested for Dr. ${doctorName}. Open the app to pay now.`,
    'payment_v2',
    { type: 'payment_request' }
  );
}

/**
 * 4. SPLIT PAYMENT REQUESTED — when a split payment is sent to the patient
 */
export async function scheduleSplitPaymentRequestNotification(doctorName, upiAmount, counterAmount, counterMethod) {
  const method = (counterMethod || 'cash').toUpperCase();
  await fire(
    '💳 Split Payment Required',
    `Pay ₹${upiAmount} via UPI for Dr. ${doctorName}. ₹${counterAmount} already paid at counter via ${method}.`,
    'payment_v2',
    { type: 'split_payment_request' }
  );
}

/**
 * 5. PAYMENT SUCCESS — fired after patient pays via Razorpay in the app
 */
export async function schedulePaymentSuccessNotification(doctorName, amount) {
  await fire(
    '✅ Payment Successful!',
    `₹${amount} paid for Dr. ${doctorName}. Reward points added to your wallet! 🎁`,
    'payment_v2',
    { type: 'payment_success' }
  );
}

/**
 * 6. SPLIT PAYMENT SUCCESS — after patient completes the online part of split payment
 */
export async function scheduleSplitPaymentSuccessNotification(doctorName, totalAmount, counterAmount, counterMethod, upiAmount) {
  const method = (counterMethod || 'cash').toUpperCase();
  await fire(
    '✅ Split Payment Complete!',
    `Full payment done for Dr. ${doctorName}: ₹${upiAmount} online + ₹${counterAmount} via ${method} at counter.`,
    'payment_v2',
    { type: 'split_payment_success' }
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// STAFF APP NOTIFICATIONS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 7. WALK-IN BOOKING CONFIRMED — for receptionist after booking a walk-in
 */
export async function scheduleWalkInBookingNotification(patientName, doctorName, dateStr, timeSlot) {
  await fire(
    '📋 Walk-in Booked',
    `${patientName} booked with Dr. ${doctorName} on ${dateStr} at ${timeSlot}.`,
    'booking_v2',
    { type: 'walkin_booking' }
  );
}

/**
 * 8. WALK-IN PAYMENT COLLECTED — for receptionist after confirming walk-in payment
 */
export async function scheduleWalkInPaymentNotification(patientName, amount, method) {
  await fire(
    '💰 Payment Collected',
    `₹${amount} received from ${patientName} via ${(method || 'cash').toUpperCase()}.`,
    'payment_v2',
    { type: 'walkin_payment' }
  );
}

/**
 * 9. CANCEL DIET NOTIFICATIONS — clears all morning and evening diet notifications
 */
export async function cancelDietNotifications() {
  if (Platform.OS === 'web' || !Notifications || Notifications.isFallback) return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const notif of scheduled) {
      const type = notif.content.data?.type;
      if (type === 'diet_morning' || type === 'diet_evening') {
        await Notifications.cancelScheduledNotificationAsync(notif.identifier);
      }
    }
  } catch (err) {
    console.warn('[notificationHelper] Error cancelling diet notifications:', err);
  }
}

/**
 * 10. SCHEDULE 30-DAY DIET NOTIFICATIONS
 * Schedules daily morning (8 AM) and evening (8 PM) notifications for the remaining days of the cycle
 */
export async function scheduleDietNotifications(nutritionPlan) {
  if (Platform.OS === 'web' || !Notifications || Notifications.isFallback) return;
  if (!nutritionPlan || !nutritionPlan.meals || nutritionPlan.meals.length === 0) return;

  try {
    // 1. Cancel existing diet notifications first to avoid duplication
    await cancelDietNotifications();

    // 2. Parse startDate
    const startDate = nutritionPlan.startDate ? new Date(nutritionPlan.startDate) : new Date();
    startDate.setHours(0, 0, 0, 0);

    const now = new Date();

    // 3. Schedule morning & evening diet notifications for the 30-day schedule
    for (const meal of nutritionPlan.meals) {
      const dayNum = meal.dayNumber; // 1 to 30

      // Today's meals notification at 8:00 AM
      const morningDate = new Date(startDate.getTime());
      morningDate.setDate(startDate.getDate() + (dayNum - 1));
      morningDate.setHours(8, 0, 0, 0);

      if (morningDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `🥦 Today's Diet Plan (Day ${dayNum})`,
            body: `🌅 Breakfast: ${meal.breakfast || 'Healthy Breakfast'} | ☀️ Lunch: ${meal.lunch || 'Balanced Lunch'}`,
            sound: true,
            priority: AndroidNotificationPriority.HIGH,
            data: { type: 'diet_morning', dayNumber: dayNum },
            ...(Platform.OS === 'android' ? { channelId: 'diet_v2' } : {}),
          },
          trigger: { type: 'date', date: morningDate },
        });
      }

      // Tomorrow's meals preparation notification at 8:00 PM the evening before
      const eveningDate = new Date(startDate.getTime());
      eveningDate.setDate(startDate.getDate() + (dayNum - 2));
      eveningDate.setHours(20, 0, 0, 0);

      if (eveningDate > now) {
        await Notifications.scheduleNotificationAsync({
          content: {
            title: `🌙 Tomorrow's Diet Plan (Day ${dayNum})`,
            body: `🍽️ Tomorrow: ${meal.breakfast || 'Healthy Breakfast'} for breakfast and ${meal.lunch || 'Balanced Lunch'} for lunch. Preparation check!`,
            sound: true,
            priority: AndroidNotificationPriority.HIGH,
            data: { type: 'diet_evening', dayNumber: dayNum },
            ...(Platform.OS === 'android' ? { channelId: 'diet_v2' } : {}),
          },
          trigger: { type: 'date', date: eveningDate },
        });
      }
    }
    console.log('[notificationHelper] 30-day diet notifications scheduled successfully.');
  } catch (error) {
    console.error('[notificationHelper] Error scheduling diet notifications:', error);
  }
}

/**
 * 11. LOGIN SUCCESSFUL — fired when user logs in successfully
 */
export async function scheduleLoginSuccessNotification(userName) {
  const name = userName ? ` ${userName}` : '';
  await fire(
    '🔑 Login Successful',
    `Welcome back${name}! You have successfully logged into Spiritual Homeopathy.`,
    'booking_v2',
    { type: 'login_success' }
  );
}
