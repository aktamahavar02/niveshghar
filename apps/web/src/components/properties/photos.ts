/**
 * Photo and document files are public static files on GujRERA's file server (vdms/download/{uid}).
 * The database supplies the ids; the browser loads the file itself, like any image URL.
 */
export const photoUrl = (uid: string) => `https://gujrera.gujarat.gov.in/vdms/download/${uid}`;
