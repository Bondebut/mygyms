import { noBreak } from './thai'
import type { Equipment, Exercise } from './types'

const FREE: Equipment[][] = [[]]
const HAND_WEIGHT: Equipment[][] = [['dumbbell'], ['kettlebell'], ['household']]

/**
 * คลังท่าฝึก
 * `avoid` และ `caution` เลือกไว้แบบระวังไว้ก่อน ผู้ฝึกที่มีผู้เชี่ยวชาญดูแลอาจทำท่าที่แอปตัดออกได้
 */
const LIST: Exercise[] = [
  // ───────── ย่อ ลุก ─────────
  {
    id: 'sit-to-stand', name: 'ลุกนั่งเก้าอี้', en: 'Sit-to-stand', pattern: 'squat', muscles: ['quads'], also: ['glutes', 'core'],
    gear: FREE, gentle: true, level: 1, mode: 'reps',
    steps: ['นั่งค่อนมาครึ่งหน้าของเก้าอี้ที่ไม่มีล้อ วางเท้ากว้างเท่าสะโพก', 'โน้มตัวไปข้างหน้าเล็กน้อย กดเท้าทั้งฝ่าลงพื้นแล้วลุกยืนจนสุด', 'ค่อยๆ ย่อลงนั่งช้าๆ ไม่ทิ้งตัว'],
    watch: 'ถ้าลุกไม่ไหว ใช้มือช่วยยันต้นขาหรือที่เท้าแขนได้',
  },
  {
    id: 'bodyweight-squat', name: 'สควอทมือเปล่า', en: 'Bodyweight squat', pattern: 'squat', muscles: ['quads'], also: ['glutes', 'core'],
    gear: FREE, level: 1, mode: 'reps', caution: ['knee', 'hip'],
    steps: ['ยืนกว้างเท่าไหล่ ปลายเท้าเปิดออกเล็กน้อย', 'ดันสะโพกไปข้างหลังแล้วย่อลงเท่าที่หลังยังตรง', 'กดส้นเท้าลุกขึ้นยืนจนสุด'],
    watch: 'เข่าชี้ไปทางเดียวกับปลายเท้า ไม่บีบเข้าหากัน',
  },
  {
    id: 'goblet-squat', name: 'สควอทถือน้ำหนักแนบอก', en: 'Goblet squat', pattern: 'squat', muscles: ['quads'], also: ['glutes', 'core'],
    gear: HAND_WEIGHT, level: 2, mode: 'reps', loadable: true, caution: ['knee', 'hip', 'lowBack', 'wrist'],
    steps: ['ถือน้ำหนักแนบอก ศอกชี้ลง ยืนกว้างเท่าไหล่', 'ย่อลงช้าๆ อกตั้ง หลังตรง', 'กดเท้าทั้งฝ่าลุกขึ้นยืน หายใจออกตอนลุก'],
    watch: 'ถ้าหลังเริ่มงอ ให้ย่อตื้นลงหรือเปลี่ยนไปถือน้ำหนักที่เบาลง',
  },
  {
    id: 'barbell-back-squat', name: 'แบ็คสควอทบาร์เบล', en: 'Barbell back squat', pattern: 'squat', muscles: ['quads'], also: ['glutes', 'core', 'hamstrings'],
    gear: [['barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['lowBack', 'neck'], caution: ['knee', 'hip', 'shoulder', 'ankle'], traits: ['heavy'],
    steps: ['ตั้งเซฟตี้บาร์ให้ต่ำกว่าระดับบาร์ตอนที่คุณย่อลงสุดเล็กน้อย แล้ววางบาร์บนกล้ามเนื้อบ่า', 'หายใจเข้า เกร็งหน้าท้อง แล้วย่อลงโดยหลังตรง', 'กดพื้นลุกขึ้น หายใจออกช่วงผ่านจุดหนัก'],
    watch: 'ต้องมีเซฟตี้บาร์หรือคนช่วยเสมอ ห้ามกลั้นหายใจนาน',
  },
  {
    id: 'leg-press', name: 'เลกเพรส', en: 'Leg press', pattern: 'squat', muscles: ['quads'], also: ['glutes', 'hamstrings'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true, caution: ['hip', 'knee'], traits: ['supine'],
    steps: ['นั่งให้หลังและสะโพกแนบเบาะ วางเท้ากว้างเท่าไหล่', 'งอเข่าลงช้าๆ จนประมาณมุมฉาก', 'ดันออกจนขาเกือบเหยียดตรง แล้วหยุดก่อนที่เข่าจะล็อก'],
    watch: 'ถ้าก้นลอยจากเบาะ แปลว่าลงลึกเกินไป',
  },

  // ───────── ก้าวขา ─────────
  {
    id: 'step-up', name: 'ก้าวขึ้นขั้นบันได', en: 'Step-up', pattern: 'lunge', muscles: ['quads'], also: ['glutes', 'calves'],
    gear: [['step']], level: 2, mode: 'reps', perSide: true, caution: ['knee', 'hip', 'ankle'], traits: ['unsteady'],
    steps: ['ยืนหน้าขั้นที่มั่นคง มีราวหรือผนังให้จับ', 'วางเท้าหนึ่งเต็มขั้น กดส้นเท้าดันตัวขึ้น', 'ขาที่อยู่บนขั้นค้างไว้ที่เดิม ค่อยๆ หย่อนขาอีกข้างลงแตะพื้น ทำครบแล้วสลับข้าง'],
    watch: 'ใช้ขาบนออกแรง ไม่ถีบส่งจากขาล่าง',
  },
  {
    id: 'split-squat', name: 'สปลิตสควอทจับพนัก', en: 'Supported split squat', pattern: 'lunge', muscles: ['quads'], also: ['glutes', 'hamstrings'],
    gear: FREE, level: 2, mode: 'reps', perSide: true, caution: ['knee', 'hip', 'ankle'],
    steps: ['ยืนก้าวขาหน้าหลัง มือจับพนักเก้าอี้หรือผนัง', 'ย่อตัวลงตรงๆ จนเข่าหลังใกล้พื้น', 'กดส้นเท้าหน้าดันตัวขึ้น ทำครบแล้วสลับข้าง'],
    watch: 'ลำตัวตั้งตรง น้ำหนักอยู่ที่ขาหน้า',
  },
  {
    id: 'reverse-lunge', name: 'ลันจ์ถอยหลังถือน้ำหนัก', en: 'Weighted reverse lunge', pattern: 'lunge', muscles: ['quads'], also: ['glutes', 'hamstrings', 'core'],
    gear: HAND_WEIGHT, level: 3, mode: 'reps', perSide: true, loadable: true, avoid: ['knee'], caution: ['hip', 'ankle', 'lowBack'], traits: ['unsteady'],
    steps: ['ยืนตรง ถือน้ำหนักข้างลำตัว', 'ก้าวถอยหลังหนึ่งก้าวแล้วย่อลงจนเข่าหลังใกล้พื้น', 'กดเท้าหน้าดันกลับมายืน ทำครบแล้วสลับข้าง'],
    watch: 'ก้าวให้กว้างพอที่ส้นเท้าหน้าไม่ลอย',
  },
  {
    id: 'bulgarian-split-squat', name: 'บัลแกเรียนสปลิตสควอท', en: 'Bulgarian split squat', pattern: 'lunge', muscles: ['quads'], also: ['glutes', 'hamstrings', 'core'],
    gear: [['bench', 'dumbbell']], level: 3, mode: 'reps', perSide: true, loadable: true, avoid: ['knee'], caution: ['hip', 'ankle', 'lowBack'], traits: ['unsteady'],
    steps: ['วางหลังเท้าข้างหนึ่งบนม้านั่ง ขาหน้าก้าวออกไปหนึ่งก้าวยาว', 'ย่อลงตรงๆ จนต้นขาหน้าเกือบขนานพื้น', 'กดส้นเท้าหน้าดันขึ้น ทำครบแล้วสลับข้าง'],
    watch: 'เริ่มจากไม่ถือน้ำหนักจนทรงตัวได้ก่อน',
  },

  // ───────── พับสะโพก ─────────
  {
    id: 'hip-hinge', name: 'ฝึกพับสะโพก', en: 'Hip hinge drill', pattern: 'hinge', muscles: ['hamstrings', 'glutes'], also: ['back'],
    gear: FREE, gentle: true, level: 1, mode: 'reps',
    steps: ['ยืนกว้างเท่าสะโพก งอเข่านิดเดียว แตะมือที่ต้นขา', 'ดันสะโพกไปข้างหลัง เลื่อนมือลงตามขา หลังตรง', 'บีบก้นดันสะโพกกลับมายืนตรง'],
    watch: 'การเคลื่อนไหวเกิดที่สะโพก ไม่ใช่ก้มหลัง',
  },
  {
    id: 'glute-bridge', name: 'ยกสะโพก', en: 'Glute bridge', pattern: 'hinge', muscles: ['glutes', 'hamstrings'], also: ['core'],
    gear: FREE, level: 1, mode: 'reps', traits: ['floor', 'supine'],
    steps: ['นอนหงายชันเข่า เท้าห่างก้นประมาณหนึ่งคืบ', 'กดส้นเท้าแล้วยกสะโพกจนลำตัวถึงเข่าเป็นเส้นตรง', 'ค้างหนึ่งจังหวะแล้ววางลงช้าๆ'],
    watch: 'ดันขึ้นด้วยก้น ไม่แอ่นหลังส่วนล่าง',
  },
  {
    id: 'single-leg-bridge', name: 'ยกสะโพกขาเดียว', en: 'Single-leg glute bridge', pattern: 'hinge', muscles: ['glutes', 'hamstrings'], also: ['core'],
    gear: FREE, level: 2, mode: 'reps', perSide: true, caution: ['lowBack', 'hip'], traits: ['floor', 'supine'],
    steps: ['นอนหงายชันเข่า ยกขาข้างหนึ่งเหยียดออก', 'กดส้นเท้าที่เหลือยกสะโพกขึ้น', 'วางลงช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'รักษาสะโพกสองข้างให้อยู่ระดับเดียวกัน',
  },
  {
    id: 'weighted-hinge', name: 'เดดลิฟต์ถือน้ำหนักจากพื้น', en: 'Kettlebell or bag deadlift', pattern: 'hinge', muscles: ['hamstrings', 'glutes'], also: ['back', 'core'],
    gear: [['kettlebell'], ['household']], level: 2, mode: 'reps', loadable: true, caution: ['lowBack', 'hip'],
    steps: ['วางน้ำหนักไว้ระหว่างเท้า พับสะโพกลงไปจับ หลังตรง', 'เกร็งหน้าท้อง กดพื้นแล้วยืนขึ้นโดยให้น้ำหนักชิดตัว', 'พับสะโพกวางกลับที่เดิมช้าๆ'],
    watch: 'ถ้าจับไม่ถึงโดยหลังตรง ให้วางน้ำหนักบนกล่องให้สูงขึ้น',
  },
  {
    id: 'db-rdl', name: 'โรมาเนียนเดดลิฟต์ดัมเบล', en: 'Dumbbell Romanian deadlift', pattern: 'hinge', muscles: ['hamstrings', 'glutes'], also: ['back'],
    gear: [['dumbbell']], level: 2, mode: 'reps', loadable: true, caution: ['lowBack', 'hip'],
    steps: ['ยืนถือดัมเบลหน้าต้นขา งอเข่านิดเดียว', 'ดันสะโพกไปข้างหลัง เลื่อนดัมเบลลงชิดขาจนตึงหลังขา', 'บีบก้นดันกลับมายืน หายใจออก'],
    watch: 'หยุดตรงจุดที่หลังเริ่มงอ ไม่ต้องแตะพื้น',
  },
  {
    id: 'barbell-rdl', name: 'โรมาเนียนเดดลิฟต์บาร์เบล', en: 'Barbell Romanian deadlift', pattern: 'hinge', muscles: ['hamstrings', 'glutes'], also: ['back'],
    gear: [['barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['lowBack'], caution: ['hip'], traits: ['heavy'],
    steps: ['ยืนถือบาร์หน้าต้นขา ไหล่ลงห่างหู', 'ดันสะโพกไปข้างหลัง บาร์ชิดขาตลอดทาง', 'ดันสะโพกกลับมายืนตรง หายใจออก'],
    watch: 'หลังต้องตรงตลอด ถ้าคุมไม่ได้ให้ใช้บาร์ที่เบาลง',
  },
  {
    id: 'barbell-deadlift', name: 'เดดลิฟต์บาร์เบล', en: 'Barbell deadlift', pattern: 'hinge', muscles: ['hamstrings', 'glutes'], also: ['back', 'quads', 'core'],
    gear: [['barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['lowBack'], caution: ['hip', 'knee', 'wrist'], traits: ['heavy'],
    steps: ['ยืนให้บาร์อยู่กลางเท้า พับสะโพกจับบาร์ หลังตรง', 'หายใจเข้า เกร็งหน้าท้อง ดันพื้นแล้วยืนขึ้น', 'พับสะโพกวางบาร์ลงโดยคุมน้ำหนัก'],
    watch: 'ไม่กระชากบาร์ ดึงให้ตึงก่อนแล้วจึงออกแรง',
  },
  {
    id: 'leg-curl', name: 'เครื่องงอขา', en: 'Leg curl machine', pattern: 'hinge', muscles: ['hamstrings'], also: ['calves'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true, caution: ['knee'],
    steps: ['ปรับเครื่องให้ข้อเข่าตรงกับแกนหมุน', 'งอเข่าดึงแป้นเข้าหาตัวช้าๆ', 'ปล่อยกลับโดยคุมจังหวะ'],
    watch: 'สะโพกแนบเบาะตลอด ไม่เหวี่ยง',
  },

  // ───────── สะโพกด้านข้าง ─────────
  {
    id: 'hip-abduction', name: 'ยืนกางขา', en: 'Standing hip abduction', pattern: 'hip', muscles: ['glutes'], also: ['core'],
    gear: FREE, level: 1, mode: 'reps', perSide: true,
    steps: ['ยืนจับพนักเก้าอี้ ลำตัวตรง', 'กางขาออกด้านข้างช้าๆ ปลายเท้าชี้ไปข้างหน้า', 'ดึงกลับช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'ไม่เอียงตัวช่วย กางแค่เท่าที่ลำตัวยังนิ่ง',
  },
  {
    id: 'hip-thrust', name: 'ฮิปทรัสต์พิงม้านั่ง', en: 'Hip thrust', pattern: 'hip', muscles: ['glutes'], also: ['hamstrings'],
    gear: [['bench', 'dumbbell'], ['bench', 'barbell']], level: 2, mode: 'reps', loadable: true, caution: ['lowBack', 'hip', 'neck'], traits: ['floor', 'supine'],
    steps: ['นั่งพื้นพิงม้านั่งที่ไม่เลื่อน วางน้ำหนักบนสะโพกโดยมีผ้ารอง', 'กดส้นเท้ายกสะโพกจนลำตัวขนานพื้น', 'ค้างหนึ่งจังหวะแล้วลดลงช้าๆ'],
    watch: 'เก็บคาง หลังไม่แอ่น ใช้ก้นออกแรง',
  },
  {
    id: 'clamshell', name: 'นอนตะแคงเปิดเข่า', en: 'Clamshell', pattern: 'hip', muscles: ['glutes'],
    gear: FREE, gentle: true, level: 1, mode: 'reps', perSide: true, traits: ['floor'],
    steps: ['นอนตะแคง งอเข่าสองข้าง ส้นเท้าชิดกัน', 'เปิดเข่าบนขึ้นโดยส้นเท้ายังแตะกัน', 'ปิดลงช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'สะโพกไม่หงายไปข้างหลัง',
  },

  // ───────── ดันแนวนอน ─────────
  {
    id: 'wall-pushup', name: 'ดันผนัง', en: 'Wall push-up', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders', 'core'],
    gear: FREE, gentle: true, level: 1, mode: 'reps',
    steps: ['ยืนห่างผนังหนึ่งช่วงแขน วางมือกว้างกว่าไหล่เล็กน้อย', 'งอศอกพาอกเข้าหาผนัง ลำตัวเป็นเส้นตรง', 'ดันออกจนแขนเกือบเหยียดสุด'],
    watch: 'ศอกเฉียงลงประมาณ 45 องศา ไม่กางเป็นตัวที',
  },
  {
    id: 'incline-pushup', name: 'วิดพื้นมือบนโต๊ะ', en: 'Incline push-up', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders', 'core'],
    gear: FREE, level: 1, mode: 'reps', caution: ['wrist', 'shoulder'],
    steps: ['วางมือบนโต๊ะหรือเคาน์เตอร์ที่ไม่เลื่อน ก้าวเท้าไปข้างหลัง', 'เกร็งหน้าท้อง งอศอกพาอกลงใกล้ขอบโต๊ะ', 'ดันขึ้นโดยลำตัวเป็นเส้นตรง'],
    watch: 'ทดสอบว่าโต๊ะมั่นคงก่อนทุกครั้ง',
  },
  {
    id: 'knee-pushup', name: 'วิดพื้นวางเข่า', en: 'Knee push-up', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders', 'core'],
    gear: FREE, level: 1, mode: 'reps', caution: ['wrist', 'shoulder', 'knee'], traits: ['floor', 'prone'],
    steps: ['คุกเข่าบนเบาะ วางมือกว้างกว่าไหล่ ลำตัวถึงเข่าเป็นเส้นตรง', 'งอศอกลดอกลงใกล้พื้น', 'ดันขึ้นโดยไม่แอ่นหลัง'],
    watch: 'สะโพกไม่ตกและไม่โก่งขึ้น',
  },
  {
    id: 'pushup', name: 'วิดพื้น', en: 'Push-up', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders', 'core'],
    gear: FREE, level: 2, mode: 'reps', caution: ['wrist', 'shoulder', 'lowBack'], traits: ['floor', 'prone'],
    steps: ['วางมือกว้างกว่าไหล่ เหยียดขา ลำตัวเป็นเส้นตรง', 'เกร็งหน้าท้องและก้น ลดอกลงใกล้พื้น', 'ดันขึ้น หายใจออก'],
    watch: 'ถ้าหลังแอ่นให้เปลี่ยนเป็นท่าวางเข่า',
  },
  {
    id: 'band-chest-press', name: 'ดันยางยืดไปข้างหน้า', en: 'Band chest press', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders', 'core'],
    gear: [['band']], level: 1, mode: 'reps', loadable: true, caution: ['shoulder'],
    steps: ['คล้องยางกับจุดยึดที่แข็งแรงด้านหลังระดับอก', 'ก้าวขาหน้าหลัง ดันมือไปข้างหน้าจนแขนเกือบสุด', 'ปล่อยกลับช้าๆ ศอกไม่เลยลำตัวมาก'],
    watch: 'ตรวจรอยขาดของยางและจุดยึดก่อนใช้',
  },
  {
    id: 'db-floor-press', name: 'นอนพื้นดันดัมเบล', en: 'Dumbbell floor press', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders'],
    gear: [['dumbbell'], ['kettlebell'], ['household']], level: 2, mode: 'reps', loadable: true, caution: ['wrist'], traits: ['floor', 'supine'],
    steps: ['นอนหงายชันเข่า ถือน้ำหนักเหนืออก', 'ลดลงจนต้นแขนแตะพื้นเบาๆ', 'ดันขึ้น หายใจออก'],
    watch: 'พื้นช่วยหยุดศอกไม่ให้ลงลึก ไหล่จึงรับแรงน้อยกว่าท่าที่นอนบนม้านั่ง',
  },
  {
    id: 'db-bench-press', name: 'เบนช์เพรสดัมเบล', en: 'Dumbbell bench press', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders'],
    gear: [['bench', 'dumbbell']], level: 2, mode: 'reps', loadable: true, caution: ['shoulder', 'wrist'], traits: ['supine'],
    steps: ['นอนบนม้านั่ง เท้าวางเต็มพื้น ถือดัมเบลเหนืออก', 'ลดลงข้างอก ศอกเฉียงประมาณ 45 องศา', 'ดันขึ้นจนแขนเกือบสุด หายใจออก'],
    watch: 'เลือกน้ำหนักที่วางลงข้างตัวได้อย่างปลอดภัย',
  },
  {
    id: 'barbell-bench-press', name: 'เบนช์เพรสบาร์เบล', en: 'Barbell bench press', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders'],
    gear: [['bench', 'barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['shoulder'], caution: ['wrist', 'neck'], traits: ['supine', 'heavy'],
    steps: ['นอนให้ตาอยู่ใต้บาร์ บีบสะบัก เท้าเต็มพื้น', 'ลดบาร์ลงแตะอกส่วนล่างโดยคุมน้ำหนัก', 'ดันขึ้น หายใจออก'],
    watch: 'ต้องมีเซฟตี้บาร์หรือคนช่วยเสมอ อย่าฝึกท่านี้คนเดียว',
  },
  {
    id: 'chest-press-machine', name: 'เครื่องดันอก', en: 'Chest press machine', pattern: 'push-h', muscles: ['chest'], also: ['triceps', 'shoulders'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true, caution: ['shoulder'],
    steps: ['ปรับเบาะให้มือจับอยู่ระดับกลางอก หลังแนบพนัก', 'ดันออกจนแขนเกือบสุด หายใจออก', 'ปล่อยกลับช้าๆ'],
    watch: 'ไหล่ไม่ยกขึ้นหาหู',
  },

  // ───────── ดันขึ้นเหนือศีรษะและไหล่ ─────────
  {
    id: 'lateral-raise', name: 'กางแขนยกข้าง', en: 'Lateral raise', pattern: 'push-v', muscles: ['shoulders'],
    gear: [['dumbbell'], ['household'], ['band']], level: 1, mode: 'reps', minor: true, loadable: true, caution: ['shoulder', 'neck'],
    steps: ['ยืนถือน้ำหนักเบาข้างลำตัว งอศอกเล็กน้อย ถ้าใช้ยางให้เหยียบกลางเส้นแล้วจับปลายสองข้าง', 'กางแขนขึ้นไม่เกินระดับไหล่', 'ลดลงช้าๆ'],
    watch: 'ใช้น้ำหนักเบา ถ้าต้องเหวี่ยงแปลว่าหนักไป',
  },
  {
    id: 'db-shoulder-press', name: 'นั่งดันไหล่', en: 'Seated shoulder press', pattern: 'push-v', muscles: ['shoulders'], also: ['triceps', 'core'],
    gear: HAND_WEIGHT, level: 2, mode: 'reps', loadable: true, caution: ['shoulder', 'neck', 'lowBack', 'wrist'],
    steps: ['นั่งหลังพิงพนัก ถือน้ำหนักระดับหู', 'ดันขึ้นเหนือศีรษะจนแขนเกือบสุด หายใจออก', 'ลดลงช้าๆ มาที่ระดับหู'],
    watch: 'หลังไม่แอ่น ถ้าแอ่นให้ใช้น้ำหนักที่เบาลง',
  },
  {
    id: 'band-shoulder-press', name: 'ดันยางยืดขึ้น', en: 'Band overhead press', pattern: 'push-v', muscles: ['shoulders'], also: ['triceps', 'core'],
    gear: [['band']], level: 2, mode: 'reps', loadable: true, caution: ['shoulder', 'neck', 'lowBack'],
    steps: ['เหยียบยางไว้ใต้เท้า จับปลายยางที่ระดับไหล่', 'ดันขึ้นเหนือศีรษะช้าๆ', 'ลดลงโดยคุมแรงดีดของยาง'],
    watch: 'เหยียบยางให้เต็มฝ่าเท้าเพื่อไม่ให้หลุด',
  },
  {
    id: 'shoulder-press-machine', name: 'เครื่องดันไหล่', en: 'Shoulder press machine', pattern: 'push-v', muscles: ['shoulders'], also: ['triceps'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true, caution: ['shoulder', 'neck'],
    steps: ['ปรับเบาะให้มือจับอยู่ระดับไหล่ หลังแนบพนัก', 'ดันขึ้นจนแขนเกือบสุด หายใจออก', 'ลดลงช้าๆ'],
    watch: 'หลังไม่แอ่นห่างจากพนัก',
  },
  {
    id: 'barbell-press', name: 'โอเวอร์เฮดเพรสบาร์เบล', en: 'Barbell overhead press', pattern: 'push-v', muscles: ['shoulders'], also: ['triceps', 'core'],
    gear: [['barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['shoulder', 'neck', 'lowBack'], caution: ['wrist'], traits: ['heavy'],
    steps: ['ยืนถือบาร์ที่หน้าไหล่ เกร็งก้นและหน้าท้อง', 'ดันบาร์ขึ้นตรงๆ เลื่อนศีรษะหลบเล็กน้อย', 'ลดลงมาที่หน้าไหล่ช้าๆ'],
    watch: 'ไม่แอ่นหลังเพื่อส่งบาร์ขึ้น',
  },

  // ───────── ดึงแนวนอน ─────────
  {
    id: 'prone-w', name: 'นอนคว่ำยกแขนตัว W', en: 'Prone W raise', pattern: 'pull-h', muscles: ['back', 'shoulders'],
    gear: FREE, level: 1, mode: 'reps', minor: true, caution: ['neck', 'shoulder', 'lowBack'], traits: ['floor', 'prone'],
    steps: ['นอนคว่ำ หน้าผากวางบนผ้า งอศอกเป็นรูปตัว W', 'บีบสะบักแล้วยกแขนและมือขึ้นจากพื้น', 'ค้างหนึ่งจังหวะแล้วลดลงช้าๆ'],
    watch: 'ยกจากสะบัก ไม่เงยคอ',
  },
  {
    id: 'wall-slide', name: 'หลังพิงผนังเลื่อนแขน', en: 'Wall slide', pattern: 'pull-h', muscles: ['back', 'shoulders'],
    gear: FREE, gentle: true, level: 1, mode: 'reps', minor: true, caution: ['shoulder'],
    steps: ['ยืนหลังพิงผนัง งอศอกเป็นมุมฉาก หลังแขนแตะผนัง', 'เลื่อนแขนขึ้นเท่าที่หลังยังแนบผนัง', 'ดึงศอกกลับลงพร้อมบีบสะบัก'],
    watch: 'ถ้าหลังแอ่นออกจากผนัง ให้เลื่อนแขนสั้นลง',
  },
  {
    id: 'band-row', name: 'ดึงยางยืดเข้าหาตัว', en: 'Band row', pattern: 'pull-h', muscles: ['back'], also: ['biceps', 'shoulders'],
    gear: [['band']], level: 1, mode: 'reps', loadable: true,
    steps: ['คล้องยางกับจุดยึดระดับอก ถอยหลังจนยางเริ่มตึง', 'ดึงศอกไปข้างหลังชิดลำตัว บีบสะบัก', 'ปล่อยกลับช้าๆ'],
    watch: 'ไหล่ลงห่างหู ลำตัวไม่เอนไปข้างหลัง',
  },
  {
    id: 'one-arm-row', name: 'ดึงน้ำหนักแขนเดียว', en: 'Supported one-arm row', pattern: 'pull-h', muscles: ['back'], also: ['biceps', 'shoulders'],
    gear: HAND_WEIGHT, level: 1, mode: 'reps', perSide: true, loadable: true, caution: ['lowBack'],
    steps: ['มือข้างหนึ่งยันเก้าอี้ที่มั่นคง พับสะโพก หลังตรง', 'ดึงศอกขึ้นไปทางกระเป๋ากางเกงหลัง', 'ลดลงช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'ไม่บิดลำตัวเพื่อช่วยดึง',
  },
  {
    id: 'cable-row', name: 'เครื่องดึงนั่ง', en: 'Seated row', pattern: 'pull-h', muscles: ['back'], also: ['biceps', 'shoulders'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true,
    steps: ['นั่งหลังตรง งอเข่าเล็กน้อย', 'ดึงมือจับเข้าหาท้อง บีบสะบัก', 'ปล่อยแขนกลับช้าๆ โดยหลังไม่งอ'],
    watch: 'ไม่โยกตัวไปมาเพื่อส่งแรง',
  },
  {
    id: 'barbell-row', name: 'ดึงบาร์เบลก้มตัว', en: 'Barbell row', pattern: 'pull-h', muscles: ['back'], also: ['biceps', 'hamstrings', 'core'],
    gear: [['barbell']], level: 3, mode: 'reps', loadable: true, avoid: ['lowBack'], caution: ['hip', 'wrist'], traits: ['heavy'],
    steps: ['พับสะโพกจนลำตัวเกือบขนานพื้น หลังตรง', 'ดึงบาร์เข้าหาสะดือ บีบสะบัก', 'ลดลงช้าๆ โดยลำตัวนิ่ง'],
    watch: 'ถ้าต้องยกตัวช่วยดึง ให้ใช้น้ำหนักที่เบาลง',
  },

  // ───────── ดึงแนวตั้ง ─────────
  {
    id: 'band-pulldown', name: 'ดึงยางยืดลง', en: 'Band pulldown', pattern: 'pull-v', muscles: ['back'], also: ['biceps'],
    gear: [['band']], level: 1, mode: 'reps', loadable: true, caution: ['shoulder'],
    steps: ['คล้องยางกับจุดยึดสูงที่แข็งแรง นั่งหรือคุกเข่าให้ยางตึง', 'ดึงศอกลงข้างลำตัว บีบสะบัก', 'ปล่อยขึ้นช้าๆ'],
    watch: 'ตรวจจุดยึดทุกครั้ง ยางที่หลุดจะดีดเข้าหน้า',
  },
  {
    id: 'lat-pulldown', name: 'แลตพูลดาวน์', en: 'Lat pulldown', pattern: 'pull-v', muscles: ['back'], also: ['biceps'],
    gear: [['machine']], level: 1, mode: 'reps', loadable: true, caution: ['shoulder'],
    steps: ['ล็อกต้นขาใต้เบาะ จับบาร์กว้างกว่าไหล่เล็กน้อย', 'ดึงบาร์ลงมาที่อกบน บีบสะบัก', 'ปล่อยขึ้นช้าๆ จนแขนเกือบสุด'],
    watch: 'ดึงลงด้านหน้าเท่านั้น ไม่ดึงหลังคอ',
  },
  {
    id: 'assisted-pullup', name: 'พูลอัพมียางช่วย', en: 'Band-assisted pull-up', pattern: 'pull-v', muscles: ['back'], also: ['biceps', 'core'],
    gear: [['pullupBar', 'band']], level: 2, mode: 'reps', caution: ['shoulder', 'neck', 'wrist'], traits: ['unsteady'],
    steps: ['คล้องยางกับบาร์แล้ววางเข่าหรือเท้าในยาง จับบาร์กว้างกว่าไหล่', 'ดึงอกขึ้นหาบาร์ ศอกชี้ลง', 'ลดตัวลงช้าๆ จนแขนเกือบสุด'],
    watch: 'ใช้ขั้นหรือเก้าอี้ที่มั่นคงขึ้นลง ไม่กระโดด',
  },
  {
    id: 'pullup', name: 'พูลอัพ', en: 'Pull-up', pattern: 'pull-v', muscles: ['back'], also: ['biceps', 'core'],
    gear: [['pullupBar']], level: 3, mode: 'reps', avoid: ['shoulder'], caution: ['neck', 'wrist'], traits: ['unsteady'],
    steps: ['จับบาร์คว่ำมือกว้างกว่าไหล่ เกร็งหน้าท้อง', 'ดึงอกขึ้นหาบาร์โดยไม่เหวี่ยง', 'ลดตัวลงช้าๆ จนแขนเกือบสุด'],
    watch: 'ถ้าทำได้ไม่ถึง 3 ครั้ง ให้ใช้ยางช่วย',
  },
  {
    id: 'face-pull', name: 'ดึงเข้าหาหน้าผาก', en: 'Band face pull', pattern: 'pull-v', muscles: ['shoulders', 'back'],
    gear: [['band'], ['machine']], level: 1, mode: 'reps', minor: true, loadable: true,
    steps: ['ตั้งจุดยึดระดับหน้า จับปลายยางหรือเชือกของเครื่องเคเบิลด้วยสองมือ', 'ดึงเข้าหาหน้าผากพร้อมเปิดศอกออก', 'ปล่อยกลับช้าๆ'],
    watch: 'ใช้แรงต้านเบา เน้นบีบสะบัก',
  },

  // ───────── แขน ─────────
  {
    id: 'biceps-curl', name: 'งอศอกยกน้ำหนัก', en: 'Biceps curl', pattern: 'arm-front', muscles: ['biceps'],
    gear: [['dumbbell'], ['household'], ['band'], ['kettlebell']], level: 1, mode: 'reps', loadable: true, caution: ['wrist'],
    steps: ['ยืนถือน้ำหนักข้างลำตัว ศอกชิดตัว ถ้าใช้ยางให้เหยียบกลางเส้นแล้วจับปลายสองข้าง', 'งอศอกยกขึ้นโดยต้นแขนนิ่ง', 'ลดลงช้าๆ'],
    watch: 'ไม่โยกตัวส่งน้ำหนัก',
  },
  {
    id: 'triceps-pressdown', name: 'กดลงบริหารหลังแขน', en: 'Triceps pressdown', pattern: 'arm-back', muscles: ['triceps'],
    gear: [['band'], ['machine']], level: 1, mode: 'reps', loadable: true, caution: ['wrist'],
    steps: ['ตั้งจุดยึดเหนือศีรษะ จับปลายยางหรือมือจับของเครื่องเคเบิล ศอกชิดลำตัว', 'กดมือลงจนแขนเหยียด', 'ปล่อยขึ้นช้าๆ โดยศอกอยู่ที่เดิม'],
    watch: 'ศอกไม่ลอยไปข้างหน้า',
  },
  {
    id: 'triceps-kickback', name: 'เหยียดศอกไปหลัง', en: 'Triceps kickback', pattern: 'arm-back', muscles: ['triceps'],
    gear: [['dumbbell'], ['household']], level: 1, mode: 'reps', perSide: true, loadable: true, caution: ['lowBack', 'wrist'],
    steps: ['มือข้างหนึ่งยันเก้าอี้ พับสะโพก ต้นแขนขนานลำตัว', 'เหยียดศอกไปข้างหลังจนแขนตรง', 'งอกลับช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'ใช้น้ำหนักเบา ต้นแขนอยู่กับที่',
  },

  // ───────── แกนกลางด้านหน้า ─────────
  {
    id: 'dead-bug', name: 'เดดบั๊ก', en: 'Dead bug', pattern: 'core-front', muscles: ['core'],
    gear: FREE, level: 1, mode: 'reps', perSide: true, traits: ['floor', 'supine'],
    steps: ['นอนหงาย ยกแขนชี้เพดาน ยกขาสองข้างขึ้นให้เข่าอยู่เหนือสะโพกและงอเป็นมุมฉาก', 'เหยียดแขนและขาคนละข้างลงใกล้พื้น หายใจออก', 'ดึงกลับแล้วสลับข้าง'],
    watch: 'หลังส่วนล่างแนบพื้นตลอด ถ้าลอยให้เหยียดสั้นลง',
  },
  {
    id: 'bird-dog', name: 'เบิร์ดด็อก', en: 'Bird dog', pattern: 'core-front', muscles: ['core', 'back'], also: ['glutes'],
    gear: FREE, level: 1, mode: 'reps', perSide: true, caution: ['wrist', 'knee'], traits: ['floor'],
    steps: ['คุกเข่าวางมือใต้ไหล่ เข่าใต้สะโพก', 'เหยียดแขนและขาคนละข้างจนขนานพื้น', 'ค้างสองวินาทีแล้วกลับ สลับข้าง'],
    watch: 'สะโพกไม่บิด หลังไม่แอ่น',
  },
  {
    id: 'standing-knee-raise', name: 'ยืนยกเข่าเกร็งท้อง', en: 'Standing knee raise', pattern: 'core-front', muscles: ['core'], also: ['quads'],
    gear: FREE, gentle: true, level: 1, mode: 'reps', perSide: true,
    steps: ['ยืนข้างผนังหรือเก้าอี้ มือหนึ่งจับไว้', 'เกร็งหน้าท้องแล้วยกเข่าขึ้นถึงระดับสะโพก', 'ค้างหนึ่งจังหวะ วางลงแล้วสลับข้าง'],
    watch: 'ลำตัวตั้งตรง ไม่เอนหลัง',
  },
  {
    id: 'incline-plank', name: 'แพลงก์มือบนโต๊ะ', en: 'Incline plank', pattern: 'core-front', muscles: ['core'], also: ['shoulders'],
    gear: FREE, level: 1, mode: 'time', caution: ['wrist', 'shoulder'], traits: ['static-hold'],
    steps: ['วางมือบนโต๊ะที่ไม่เลื่อน ก้าวเท้าไปข้างหลัง', 'เกร็งหน้าท้องและก้น ลำตัวเป็นเส้นตรง', 'หายใจตามปกติจนครบเวลา'],
    watch: 'ถ้าต้องกลั้นหายใจ แปลว่าค้างนานเกินไป',
  },
  {
    id: 'plank', name: 'แพลงก์', en: 'Forearm plank', pattern: 'core-front', muscles: ['core'], also: ['shoulders'],
    gear: FREE, level: 2, mode: 'time', caution: ['shoulder', 'lowBack'], traits: ['floor', 'prone', 'static-hold'],
    steps: ['วางท่อนแขนบนพื้น ศอกใต้ไหล่ เหยียดขา', 'เกร็งหน้าท้องและก้น ลำตัวเป็นเส้นตรง', 'หายใจตามปกติจนครบเวลา'],
    watch: 'หยุดเมื่อสะโพกเริ่มตก',
  },

  // ───────── แกนกลางด้านข้าง ─────────
  {
    id: 'side-plank-knee', name: 'แพลงก์ข้างวางเข่า', en: 'Side plank from knees', pattern: 'core-side', muscles: ['core'], also: ['glutes'],
    gear: FREE, level: 1, mode: 'time', perSide: true, caution: ['shoulder', 'neck'], traits: ['floor', 'static-hold'],
    steps: ['นอนตะแคงงอเข่า ศอกอยู่ใต้ไหล่', 'ยกสะโพกจนไหล่ถึงเข่าเป็นเส้นตรง', 'หายใจตามปกติจนครบเวลาแล้วสลับข้าง'],
    watch: 'ดันพื้นไว้ ไม่ทิ้งน้ำหนักลงไหล่',
  },
  {
    id: 'side-plank', name: 'แพลงก์ข้าง', en: 'Side plank', pattern: 'core-side', muscles: ['core'], also: ['glutes', 'shoulders'],
    gear: FREE, level: 2, mode: 'time', perSide: true, caution: ['shoulder', 'neck', 'ankle'], traits: ['floor', 'static-hold'],
    steps: ['นอนตะแคงเหยียดขา ศอกอยู่ใต้ไหล่', 'ยกสะโพกจนลำตัวเป็นเส้นตรง', 'หายใจตามปกติจนครบเวลาแล้วสลับข้าง'],
    watch: 'สะโพกไม่ตกและไม่หงายไปข้างหลัง',
  },
  {
    id: 'pallof-press', name: 'ดันต้านแรงบิด', en: 'Pallof press', pattern: 'core-side', muscles: ['core'],
    gear: [['band'], ['machine']], level: 1, mode: 'reps', perSide: true, loadable: true,
    steps: ['ยืนหันข้างให้จุดยึด จับยางหรือมือจับของเครื่องเคเบิลสองมือไว้หน้าอก', 'ดันมือออกตรงหน้าโดยลำตัวไม่หมุนตามยาง', 'ค้างสองวินาทีแล้วดึงกลับ ทำครบแล้วสลับข้าง'],
    watch: 'ถ้าลำตัวหมุนตาม ให้ขยับเข้าใกล้จุดยึด',
  },
  {
    id: 'suitcase-hold', name: 'เดินถือน้ำหนักข้างเดียว', en: 'Suitcase carry', pattern: 'core-side', muscles: ['core'], also: ['shoulders'],
    gear: HAND_WEIGHT, level: 1, mode: 'time', perSide: true, loadable: true, caution: ['ankle'], traits: ['unsteady', 'static-hold'],
    steps: ['ถือน้ำหนักข้างเดียว ยืนตัวตรง', 'เดินช้าๆ โดยลำตัวไม่เอียงไปข้างใด', 'ครบเวลาแล้วสลับมือ'],
    watch: 'เคลียร์ทางเดินไม่ให้มีของขวาง',
  },

  // ───────── น่อง ─────────
  {
    id: 'calf-raise', name: 'เขย่งปลายเท้า', en: 'Calf raise', pattern: 'calf', muscles: ['calves'],
    gear: FREE, level: 1, mode: 'reps', caution: ['ankle'],
    steps: ['ยืนจับผนังหรือพนักเก้าอี้', 'เขย่งขึ้นจนสุดปลายเท้า ค้างหนึ่งจังหวะ', 'ลดส้นลงช้าๆ'],
    watch: 'ลงน้ำหนักที่โคนนิ้วหัวแม่เท้า ไม่บิดข้อเท้าออก',
  },
  {
    id: 'single-leg-calf-raise', name: 'เขย่งขาเดียว', en: 'Single-leg calf raise', pattern: 'calf', muscles: ['calves'],
    gear: FREE, level: 2, mode: 'reps', perSide: true, caution: ['ankle'],
    steps: ['ยืนขาเดียว มือจับผนัง', 'เขย่งขึ้นจนสุด ค้างหนึ่งจังหวะ', 'ลดส้นลงช้าๆ ทำครบแล้วสลับข้าง'],
    watch: 'จับผนังไว้เพื่อทรงตัว ไม่ใช่เพื่อดึงตัวขึ้น',
  },

  // ───────── ทรงตัว ─────────
  {
    id: 'tandem-stand', name: 'ยืนต่อเท้า', en: 'Tandem stand', pattern: 'balance', muscles: ['core', 'calves'],
    gear: FREE, level: 1, mode: 'time', perSide: true,
    steps: ['ยืนข้างผนังหรือเคาน์เตอร์ให้คว้าได้ทันที', 'วางส้นเท้าหนึ่งชิดปลายเท้าอีกข้าง', 'มองตรงไปข้างหน้าจนครบเวลาแล้วสลับเท้า'],
    watch: 'ถ้าเซให้แตะผนังได้ ไม่ต้องฝืน',
  },
  {
    id: 'single-leg-stand', name: 'ยืนขาเดียว', en: 'Single-leg stand', pattern: 'balance', muscles: ['core', 'glutes', 'calves'],
    gear: FREE, level: 1, mode: 'time', perSide: true, caution: ['ankle'],
    steps: ['ยืนข้างผนังหรือเคาน์เตอร์ให้คว้าได้ทันที', 'ยกเท้าข้างหนึ่งขึ้นเล็กน้อย งอเข่าข้างที่ยืนนิดเดียว', 'ค้างจนครบเวลาแล้วสลับข้าง'],
    watch: 'ถ้ายังไม่มั่นใจ ใช้ปลายนิ้วแตะผนังไว้',
  },
  {
    id: 'heel-toe-walk', name: 'เดินต่อเท้า', en: 'Heel-to-toe walk', pattern: 'balance', muscles: ['core', 'calves'],
    gear: FREE, level: 2, mode: 'time', caution: ['ankle'], traits: ['unsteady'],
    steps: ['เดินขนานผนังหรือเคาน์เตอร์', 'วางส้นเท้าหน้าชิดปลายเท้าหลังทุกก้าว', 'เดินช้าๆ มองไปข้างหน้าจนครบเวลา'],
    watch: 'เก็บพรมและสายไฟออกจากทางเดิน',
  },
  {
    id: 'weight-shift', name: 'ถ่ายน้ำหนักซ้ายขวา', en: 'Side weight shift', pattern: 'balance', muscles: ['core', 'glutes'],
    gear: FREE, gentle: true, level: 1, mode: 'time',
    steps: ['ยืนกว้างเท่าสะโพก หันหน้าเข้าเคาน์เตอร์', 'ค่อยๆ ถ่ายน้ำหนักไปขาหนึ่งจนอีกเท้าเกือบลอย', 'กลับมาตรงกลางแล้วไปอีกข้าง'],
    watch: 'มือแตะเคาน์เตอร์ไว้ได้ตลอด',
  },

  // ───────── อบอุ่นร่างกาย ─────────
  {
    id: 'march', name: 'ย่ำเท้าแกว่งแขน', en: 'March in place', pattern: 'warmup', muscles: ['quads', 'calves'],
    gear: FREE, level: 1, mode: 'time',
    steps: ['ย่ำเท้าอยู่กับที่ แกว่งแขนสลับ', 'เริ่มช้าแล้วค่อยเร็วขึ้นจนตัวเริ่มอุ่น'],
    watch: 'ยังพูดคุยได้สบาย',
  },
  {
    id: 'arm-circles', name: 'หมุนแขน', en: 'Arm circles', pattern: 'warmup', muscles: ['shoulders'],
    gear: FREE, level: 1, mode: 'time', caution: ['shoulder'],
    steps: ['ยืนตัวตรง กางแขนออกข้างลำตัว หมุนแขนไปข้างหลังเป็นวงเล็กๆ ช้าๆ', 'ครึ่งเวลาหลังหมุนไปข้างหน้า'],
    watch: 'ทำวงเล็กลงหรือลดแขนต่ำลงถ้ารู้สึกขัดในไหล่',
  },
  {
    id: 'easy-hinge', name: 'พับสะโพกเบาๆ', en: 'Easy hip hinge', pattern: 'warmup', muscles: ['hamstrings', 'glutes'],
    gear: FREE, level: 1, mode: 'time',
    steps: ['ยืนมือแตะต้นขา ดันสะโพกไปข้างหลังครึ่งทาง', 'กลับมายืนตรง ทำต่อเนื่องช้าๆ'],
    watch: 'หลังตรงตลอด',
  },
  {
    id: 'half-squat', name: 'ย่อครึ่งทาง', en: 'Half squat', pattern: 'warmup', muscles: ['quads', 'glutes'],
    gear: FREE, level: 1, mode: 'time', caution: ['knee'],
    steps: ['ยืนจับพนักเก้าอี้ ย่อลงครึ่งทาง', 'ลุกขึ้นช้าๆ ทำต่อเนื่อง'],
    watch: 'ย่อแค่ช่วงที่ไม่เจ็บ',
  },
  {
    id: 'cat-cow', name: 'โก่งและแอ่นหลังช้าๆ', en: 'Cat-cow', pattern: 'warmup', muscles: ['core', 'back'],
    gear: FREE, level: 1, mode: 'time', caution: ['wrist', 'knee'], traits: ['floor', 'spinal-flexion'],
    steps: ['คุกเข่าวางมือใต้ไหล่', 'หายใจออกโก่งหลังขึ้น หายใจเข้าแอ่นลงเบาๆ'],
    watch: 'เคลื่อนช้าในช่วงที่สบาย',
  },

  // ───────── ยืดเหยียด ─────────
  {
    id: 'calf-stretch', name: 'ยืดน่องกับผนัง', en: 'Wall calf stretch', pattern: 'stretch', muscles: ['calves'],
    gear: FREE, level: 1, mode: 'time', perSide: true,
    steps: ['มือยันผนัง ก้าวขาหนึ่งไปข้างหลัง ส้นติดพื้น', 'โน้มตัวไปข้างหน้าจนตึงน่อง ค้างแล้วสลับข้าง'],
    watch: 'ตึงได้ แต่ต้องไม่เจ็บ',
  },
  {
    id: 'hamstring-stretch', name: 'ยืดหลังขา', en: 'Seated hamstring stretch', pattern: 'stretch', muscles: ['hamstrings'],
    gear: FREE, level: 1, mode: 'time', perSide: true,
    steps: ['นั่งขอบเก้าอี้ เหยียดขาข้างหนึ่ง ส้นแตะพื้น', 'พับจากสะโพกไปข้างหน้า หลังตรง ค้างแล้วสลับข้าง'],
    watch: 'ถ้าชาลงขา ให้หยุดท่านี้',
  },
  {
    id: 'hip-flexor-stretch', name: 'ยืดหน้าสะโพก', en: 'Standing hip flexor stretch', pattern: 'stretch', muscles: ['quads', 'glutes'],
    gear: FREE, level: 1, mode: 'time', perSide: true, caution: ['knee'],
    steps: ['ยืนก้าวขาหน้าหลัง มือจับพนักเก้าอี้', 'เกร็งก้นข้างเดียวกับขาหลัง แล้วดันสะโพกไปข้างหน้า ค้างแล้วสลับข้าง'],
    watch: 'ไม่แอ่นหลังส่วนล่าง',
  },
  {
    id: 'chest-stretch', name: 'ยืดอกกับผนัง', en: 'Wall chest stretch', pattern: 'stretch', muscles: ['chest', 'shoulders'],
    gear: FREE, level: 1, mode: 'time', perSide: true, caution: ['shoulder'],
    steps: ['วางท่อนแขนกับผนังระดับอก', 'หมุนลำตัวออกช้าๆ จนตึงหน้าอก ค้างแล้วสลับข้าง'],
    watch: 'หยุดถ้าเจ็บแปลบที่หน้าไหล่',
  },
  {
    id: 'shoulder-stretch', name: 'ยืดหลังไหล่', en: 'Cross-body shoulder stretch', pattern: 'stretch', muscles: ['shoulders', 'back'],
    gear: FREE, level: 1, mode: 'time', perSide: true,
    steps: ['ยกแขนข้างหนึ่งพาดผ่านอก', 'ใช้อีกมือดึงต้นแขนเข้าหาตัวเบาๆ ค้างแล้วสลับข้าง'],
    watch: 'ไหล่ลงห่างหู',
  },
  {
    id: 'childs-pose', name: 'ท่าเด็ก', en: "Child's pose", pattern: 'stretch', muscles: ['back', 'glutes'],
    gear: FREE, level: 1, mode: 'time', caution: ['knee', 'ankle', 'shoulder'], traits: ['floor', 'spinal-flexion', 'prone', 'inverted'],
    steps: ['คุกเข่านั่งลงบนส้นเท้า ก้มตัวลงให้หน้าผากใกล้พื้น เหยียดแขนไปข้างหน้า', 'หายใจช้าๆ จนครบเวลา'],
    watch: 'รองหมอนใต้สะโพกถ้านั่งไม่ถึงส้น',
  },
]

export const EXERCISES: readonly Exercise[] = LIST.map((e) => ({ ...e, name: noBreak(e.name), steps: e.steps.map(noBreak), watch: noBreak(e.watch) }))

export const EXERCISE_BY_ID: ReadonlyMap<string, Exercise> = new Map(EXERCISES.map((e) => [e.id, e]))

export function getExercise(id: string): Exercise {
  const e = EXERCISE_BY_ID.get(id)
  if (!e) throw new Error(`ไม่พบท่า ${id}`)
  return e
}
