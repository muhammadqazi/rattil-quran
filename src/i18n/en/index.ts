import audio from './audio';
import common from './common';
import design from './design';
import designHome from './design-home';
import designRead from './design-read';
import designTools from './design-tools';
import mosques from './mosques';
import notify from './notify';
import onboarding from './onboarding';
import prayer from './prayer';
import ramadan from './ramadan';
import reader from './reader';

/** Every English string in the app: the reference all other languages follow key for key. */
export const en = { ...common, ...onboarding, ...reader, ...prayer, ...audio, ...ramadan, ...notify, ...mosques, ...design, ...designHome, ...designRead, ...designTools };
