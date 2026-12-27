import audio from './audio';
import common from './common';
import mosques from './mosques';
import notify from './notify';
import onboarding from './onboarding';
import prayer from './prayer';
import ramadan from './ramadan';
import reader from './reader';

export const tr = { ...common, ...onboarding, ...reader, ...prayer, ...audio, ...ramadan, ...notify, ...mosques };
