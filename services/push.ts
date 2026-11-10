// Partner phone: the 3rd-try alarm arrives as a push on a loud "alarm" channel, with an
// "I'm calling now" button. The relay repeats it every 60 s until that button is tapped.
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { partnerApi } from './partner';

let ready = false;
/** Channel, button and tap handling (once, at app start). */
export function initPush() {
  if (ready) return;
  ready = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldPlaySound: true, shouldSetBadge: false, shouldShowBanner: true, shouldShowList: true }),
  });
  if (Platform.OS === 'android')
    Notifications.setNotificationChannelAsync('alarm', {
      name: 'Partner alarm',
      importance: Notifications.AndroidImportance.MAX,
      sound: 'alarm.wav',
      vibrationPattern: [0, 800, 400, 800, 400, 800],
      enableVibrate: true,
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    }).catch(() => {});
  Notifications.setNotificationCategoryAsync('alarm', [{ identifier: 'ack', buttonTitle: "I'm calling now", options: { opensAppToForeground: true } }]).catch(() => {});
  Notifications.addNotificationResponseReceivedListener((r) => {
    const data = r.notification.request.content.data as { kind?: string; user?: string };
    if (data?.kind === 'alarm' && data.user && r.actionIdentifier === 'ack') partnerApi.ack(data.user).catch(() => {});
    if (data?.kind) router.push('/partner');
  });
}

/** Asks for permission and gives the relay this phone's push token. False if not possible. */
export async function registerPush() {
  try {
    if (!(await Notifications.requestPermissionsAsync()).granted) return false;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await partnerApi.savePush(data);
    return true;
  } catch {
    return false; // no FCM / APNs credentials in this build yet
  }
}

/** The web view rings while open; the phone rings by push. */
export const ring = (_on: boolean, _text: string) => {};
export const enableSound = async () => true;
