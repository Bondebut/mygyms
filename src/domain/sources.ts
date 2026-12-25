/** เอกสารที่กฎในแอปอ้างอิง ทุกลิงก์เปิดอ่านและเทียบตัวเลขแล้ว ยกเว้นที่ระบุไว้ใน docs/SAFETY.md */
export interface Source {
  title: string
  by: string
  /** ว่างไว้เมื่อเอกสารไม่ได้บอกปีที่เผยแพร่ */
  year: string
  url: string
}

const S = {
  who: { title: 'Guidelines on physical activity and sedentary behaviour', by: 'องค์การอนามัยโลก (WHO)', year: '2020', url: 'https://www.ncbi.nlm.nih.gov/books/NBK566048/' },
  acsmScreen: { title: "Updating ACSM's Recommendations for Exercise Preparticipation Health Screening", by: 'American College of Sports Medicine', year: '2015', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7059860' },
  parq: { title: 'PAR-Q+ (อ้างอิงเรื่องอายุ การเจ็บป่วย และอายุของผลคัดกรอง ไม่ได้คัดลอกคำถาม)', by: 'PAR-Q+ Collaboration', year: '2025', url: 'https://southlake.ca/wp-content/uploads/2025/02/PARQPlus2025-Form-fillable.pdf' },
  acsmStrength: { title: 'Resistance Training Prescription for Muscle Function, Hypertrophy, and Physical Performance in Healthy Adults', by: 'ACSM Position Stand', year: '2026', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823' },
  acsmProgress: { title: 'Progression Models in Resistance Training for Healthy Adults', by: 'ACSM Position Stand', year: '2009', url: 'https://sfu.ca/~ryand/kin343/ACSMresistance.pdf' },
  acsmFitt: { title: 'Quantity and Quality of Exercise (สรุปจาก ACSM Position Stand)', by: 'University of New Mexico', year: '2011', url: 'https://www.unm.edu/~lkravitz/Article%20folder/ACSMGuidelinesUNM.pdf' },
  intensity: { title: 'ตารางระดับความหนักของคาร์ดิโอตาม ACSM', by: 'PubMed Central', year: '2024', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11222904/table/tab2' },
  hrmax: { title: 'Age-Predicted Maximal Heart Rate Revisited', by: 'Tanaka และคณะ', year: '2001', url: 'https://webs.um.es/jlyuste/documts/tanaka.pdf' },
  betaBlocker: { title: 'Beta blockers: How do they affect exercise?', by: 'Mayo Clinic', year: '', url: 'https://www.mayoclinic.org/diseases-conditions/high-blood-pressure/expert-answers/beta-blockers/faq-20058369' },
  running: { title: 'How much running is too much? (ผู้วิ่ง 5,200 คน)', by: 'British Journal of Sports Medicine', year: '2025', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12421110' },
  bp: { title: 'Absolute and Relative Contraindications: Aerobic and Resistance Exercises', by: 'Integrated Blood Pressure Control', year: '2024', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10959113/table/t0001' },
  bpTraining: { title: 'Exercise for the Prevention and Treatment of Hypertension', by: 'ACSM', year: '2019', url: 'https://acsm.org/exercise-for-the-prevention-and-treatment-of-hypertension/' },
  cardiacRehab: { title: 'Cardiac Rehabilitation and Secondary Prevention (อ้างอิงเรื่องชีพจรและการเว้นหลังป่วย)', by: 'กระทรวงสาธารณสุขซาอุดีอาระเบีย', year: '', url: 'https://www.moh.gov.sa/Ministry/MediaCenter/Publications/Documents/Guideline-Cardiac-Rehabilitation-Secondary-Prevention.pdf' },
  thaiBmi: { title: 'แนวทางการวิเคราะห์ข้อมูลการคัดกรองสุขภาพ (เกณฑ์ BMI และรอบเอว)', by: 'กรมควบคุมโรค', year: '', url: 'https://ddc.moph.go.th/uploads/publish/1435120230608073034.pdf' },
  weightRate: { title: '12 tips to help you lose weight', by: 'NHS', year: '2023', url: 'https://www.nhs.uk/live-well/healthy-weight/managing-your-weight/12-tips-to-help-you-lose-weight/' },
  weightExercise: { title: 'Exercise training in adults with overweight or obesity', by: 'European Association for the Study of Obesity', year: '2021', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8365734/table/obr13273-tbl-0003' },
  eating: { title: 'Overweight and obesity management (NG246)', by: 'NICE', year: '2025', url: 'https://www.nice.org.uk/guidance/ng246/resources/overweight-and-obesity-management-pdf-66143959958725' },
  pregnancy: { title: 'Canadian Guideline for Physical Activity throughout Pregnancy', by: 'CSEP และ SOGC', year: '2019', url: 'https://csepguidelines.ca/?p=1037' },
  postpartum: { title: 'Canadian guideline for physical activity throughout the first year post partum', by: 'CSEP', year: '2025', url: 'https://www.casem-acmse.org/wp-content/uploads/2025/04/515.full_.pdf' },
  diabetes: { title: 'Physical Activity/Exercise and Diabetes', by: 'American Diabetes Association', year: '2016', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6908414' },
  osteoporosis: { title: 'Strong, steady and straight: exercise for osteoporosis', by: 'UK consensus statement, BJSM', year: '2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9304091' },
  falls: { title: 'World guidelines for falls prevention and management for older adults', by: 'Age and Ageing', year: '2022', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9523684/' },
  backpain: { title: 'Back pain', by: 'NHS', year: '2026', url: 'https://www.nhs.uk/conditions/back-pain/' },
  niems: { title: 'ข้อควรรู้ก่อนโทรแจ้งสายด่วน 1669', by: 'สถาบันการแพทย์ฉุกเฉินแห่งชาติ ผ่านกรมประชาสัมพันธ์', year: '', url: 'https://www.prd.go.th/th/content/category/detail/id/35/iid/244285' },
  pm25: { title: 'เลี่ยงออกกำลังกายกลางแจ้งเมื่อฝุ่น PM2.5 สูง', by: 'กรมอนามัย ผ่าน Hfocus', year: '2569', url: 'https://www.hfocus.org/content/2026/12/40585' },
} satisfies Record<string, Source>

export type SourceId = keyof typeof S
export const SOURCES: Record<SourceId, Source> = S
