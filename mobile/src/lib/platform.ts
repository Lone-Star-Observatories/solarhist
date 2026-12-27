import { Platform } from 'react-native';

/** The Mac build gets image-first layouts. Set EXPO_PUBLIC_MAC_LAYOUT=1 to see them on an iPad simulator. */
export const isMac = (Platform.OS === 'ios' && Platform.isMacCatalyst) || process.env.EXPO_PUBLIC_MAC_LAYOUT === '1';

/** Height of the title bar and tabs that Mac content scrolls under. */
export const MAC_BAR = 52;
