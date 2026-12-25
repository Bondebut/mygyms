export const installed = () => matchMedia('(display-mode: standalone)').matches

/** iPhone และ iPad เก็บข้อมูลของแอปที่ติดตั้งแยกจาก Safari จึงควรติดตั้งก่อนกรอกข้อมูล */
export const shouldInstallFirst = () => !__SINGLE_FILE__ && !installed() && /iPhone|iPad/.test(navigator.userAgent)
