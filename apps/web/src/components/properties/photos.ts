/**
 * Photo and document files are public static files on GujRERA's file server (vdms/download/{uid}).
 * The database supplies the ids; the browser loads the file itself, like any image URL.
 */
export { gujreraFileUrl as photoUrl } from "@niveshghar/api/rera/format";
