import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import Constants from 'expo-constants';

// The web client id makes Google issue an ID token the relay can check.
GoogleSignin.configure({ webClientId: Constants.expoConfig?.extra?.googleWebClientId, iosClientId: Constants.expoConfig?.extra?.googleIosClientId });

/** Google ID token, or null if the user closed the sign-in sheet. */
export async function googleIdToken(): Promise<string | null> {
  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    await GoogleSignin.signOut().catch(() => {}); // always show the account picker
    const res = await GoogleSignin.signIn();
    return res.type === 'success' ? res.data.idToken : null;
  } catch (e) {
    if (isErrorWithCode(e) && (e.code === statusCodes.SIGN_IN_CANCELLED || e.code === statusCodes.IN_PROGRESS)) return null;
    throw e;
  }
}
