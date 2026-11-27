export interface MemberProfile {
  member_id: number;
  username: string;
  full_name: string;
  gender: string | null;
  birth_date: string | null;
  age: number | null;
  email: string;
  phone: string | null;
  created_at: string;
}

export interface AssessmentRecord {
  log_id: number;
  member_id: number | null;
  q1_score: number;
  q2_score: number;
  q3_score: number;
  q4_score: number;
  q5_score: number;
  q6_score: number;
  q7_score: number;
  total_score: number;
  has_agoraphobia: boolean;
  severity_level: string;
  assessed_at: string;
  sheets_synced?: boolean;
}

export interface DashboardStats {
  totalAssessments: number;
  totalMembers: number;
  averageScore: number;
  agoraphobiaCount: number;
  agoraphobiaRate: number;
  severityDistribution: {
    level: string;
    shortLabel: string;
    count: number;
    percentage: number;
    color: string;
  }[];
  questionAverages: {
    key: string;
    shortTitle: string;
    average: number;
  }[];
  dailyTrend: {
    date: string;
    count: number;
    avgScore: number;
  }[];
  recentLogs: {
    log_id: number;
    total_score: number;
    has_agoraphobia: boolean;
    severity_level: string;
    assessed_at: string;
    is_member: boolean;
  }[];
  sheetsStatus: {
    spreadsheetId: string;
    mode: 'service_account' | 'apps_script' | 'local_with_export';
    configured: boolean;
    pendingMembers: number;
    pendingAssessments: number;
  };
}

export interface PdssQuestion {
  id: number;
  field: 'q1_score' | 'q2_score' | 'q3_score' | 'q4_score' | 'q5_score' | 'q6_score' | 'q7_score';
  shortTitle: string;
  question: string;
  note?: string;
  isAgoraphobiaIndicator?: boolean;
}

export const PDSS_QUESTIONS: PdssQuestion[] = [
  {
    id: 1,
    field: 'q1_score',
    shortTitle: 'ความถี่อาการแพนิค',
    question: 'คุณมีอาการแพนิคแบบเต็มรูปแบบหรืออาการบางส่วนมากแค่ไหน',
  },
  {
    id: 2,
    field: 'q2_score',
    shortTitle: 'ความรบกวนจิตใจ',
    question: 'หากคุณมีอาการแพนิคเต็มรูปแบบ หรืออาการบางส่วน อาการเหล่านั้นรบกวนคุณมากน้อยแค่ไหน',
  },
  {
    id: 3,
    field: 'q3_score',
    shortTitle: 'ความกังวลว่าจะเกิดซ้ำ',
    question: 'คุณกังวลหรือรู้สึกกลัวว่าจะมีอาการแพนิคอีกครั้งมากน้อยแค่ไหน',
  },
  {
    id: 4,
    field: 'q4_score',
    shortTitle: 'การหลีกเลี่ยงสถานที่',
    question:
      'มีสถานที่หรือสถานการณ์ใดบ้าง (เช่น การเดินทางด้วยรถสาธารณะ โรงภาพยนตร์ ฝูงชน สะพาน อุโมงค์ ศูนย์การค้า การอยู่คนเดียว) ที่คุณหลีกเลี่ยงหรือรู้สึกกลัวว่าจะมีอาการแพนิคเกิดขึ้น',
    note: 'ตัวชี้วัดภาวะกลัวที่ชุมชน (Agoraphobia)',
    isAgoraphobiaIndicator: true,
  },
  {
    id: 5,
    field: 'q5_score',
    shortTitle: 'การหลีกเลี่ยงกิจกรรม',
    question:
      'มีกิจกรรมใดบ้าง (เช่น ออกแรงกาย ความสัมพันธ์ทางเพศ อาบน้ำอุ่น ดื่มกาแฟ ดูหนังตื่นเต้นหรือหนังสยองขวัญ) ที่คุณรู้สึกไม่สบายใจ รู้สึกกลัว อยากหลีกเลี่ยง หรือหยุดทำกิจกรรมนั้น เนื่องจากกังวลว่าจะทำให้เกิดอาการทางกายเหมือนกับตอนที่มีอาการแพนิค หรือคุณกลัวว่ากิจกรรมนั้นอาจทำให้เกิดอาการแพนิค',
  },
  {
    id: 6,
    field: 'q6_score',
    shortTitle: 'ผลกระทบต่อการงาน/บ้าน',
    question:
      'อาการต่างๆ ที่กล่าวมาข้างต้น (อาการแพนิคแบบเต็มรูปแบบ อาการบางส่วน ความกังวลเกี่ยวกับอาการ และความกลัวต่อสถานการณ์และกิจกรรมต่างๆ เนื่องจากอาการแพนิค) ส่งผลต่อความสามารถในการทำงานหรือหน้าที่ความรับผิดชอบที่บ้านอย่างไร',
    note: 'หากความรับผิดชอบที่ทำงานหรือที่บ้านของคุณน้อยกว่าปกติในช่วงสัปดาห์ที่ผ่านมา ให้ตอบเหมือนว่าความรับผิดชอบต่างๆ เป็นไปตามปกติ',
  },
  {
    id: 7,
    field: 'q7_score',
    shortTitle: 'ผลกระทบต่อสังคม',
    question:
      'อาการแพนิคแบบเต็มรูปแบบ อาการบางส่วน ความกังวลเกี่ยวกับอาการ และความกลัวต่อสถานการณ์และกิจกรรมต่างๆ เนื่องจากอาการแพนิค ส่งผลต่อการใช้ชีวิตในสังคมของคุณอย่างไร',
  },
];

export interface PdssOption {
  score: number;
  label: string;
  description: string;
}

export const PDSS_OPTIONS: PdssOption[] = [
  {
    score: 0,
    label: '0 คะแนน',
    description: 'ไม่มีอาการ / ไม่รบกวนเลย / ไม่มีผลกระทบ',
  },
  {
    score: 1,
    label: '1 คะแนน',
    description: 'เล็กน้อย / นานๆ ครั้ง',
  },
  {
    score: 2,
    label: '2 คะแนน',
    description: 'ปานกลาง / เห็นได้ชัดแต่ยังรับมือได้',
  },
  {
    score: 3,
    label: '3 คะแนน',
    description: 'รุนแรง / บ่อยมาก / ส่งผลอย่างมาก',
  },
  {
    score: 4,
    label: '4 คะแนน',
    description: 'รุนแรงมาก / เกือบตลอดเวลา / ใช้ชีวิตตามปกติไม่ได้',
  },
];

export interface SeverityMeta {
  level: string;
  shortLabel: string;
  rangeLabel: string;
  emoji: string;
  headline: string;
  summary: string;
  accentHex: string;
  bgClass: string;
  borderClass: string;
  textClass: string;
  recommendations: string[];
  needsMedicalCare: boolean;
}

export function getSeverityMeta(totalScore: number): SeverityMeta {
  if (totalScore <= 2) {
    return {
      level: 'อยู่ในเกณฑ์ปกติ',
      shortLabel: 'ปกติ',
      rangeLabel: '0–2 คะแนน',
      emoji: '🌿',
      headline: 'สุขภาพใจอยู่ในเกณฑ์ปกติ สมดุลดี',
      summary:
        'ระดับอาการแพนิคของคุณอยู่ในเกณฑ์ปกติ ไม่พบสัญญาณรบกวนการใช้ชีวิตประจำวัน ขอให้ดูแลสุขภาวะทางใจอย่างสม่ำเสมอต่อไป',
      accentHex: '#10B981',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-200',
      textClass: 'text-emerald-800',
      needsMedicalCare: false,
      recommendations: [
        'รักษาสมดุลการนอนหลับ 7–8 ชั่วโมงต่อวัน และออกกำลังกายสม่ำเสมอ',
        'ฝึกการหายใจลึกๆ (Deep Breathing) เมื่อเจอความเครียดในชีวิตประจำวัน',
        'ลดเครื่องดื่มที่มีคาเฟอีนสูงหากรู้สึกหัวใจเต้นเร็วหรือกระสับกระส่าย',
        'กลับมาประเมินซ้ำเป็นระยะเพื่อเฝ้าระวังสุขภาพใจอย่างต่อเนื่อง',
      ],
    };
  }
  if (totalScore <= 7) {
    return {
      level: 'เริ่มมีอาการเล็กน้อย',
      shortLabel: 'ก้ำกึ่ง',
      rangeLabel: '3–7 คะแนน',
      emoji: '🌤️',
      headline: 'เริ่มมีอาการเล็กน้อย ควรสังเกตและผ่อนคลาย',
      summary:
        'คุณเริ่มมีอาการตื่นตระหนกหรือความกังวลในระดับเล็กน้อย ยังสามารถจัดการชีวิตประจำวันได้ แต่ควรเริ่มฝึกทักษะผ่อนคลายเพื่อป้องกันไม่ให้อาการเพิ่มขึ้น',
      accentHex: '#14B8A6',
      bgClass: 'bg-teal-50',
      borderClass: 'border-teal-200',
      textClass: 'text-teal-800',
      needsMedicalCare: false,
      recommendations: [
        'ฝึกเทคนิคการหายใจช้าๆ แบบ 4-4-6 (หายใจเข้า 4 วิ กลั้น 4 วิ ผ่อน 6 วิ) วันละ 5–10 นาที',
        'จดบันทึกสถานการณ์หรือความคิดที่กระตุ้นให้เกิดอาการเพื่อทำความเข้าใจรูปแบบของตนเอง',
        'หลีกเลี่ยงการอดนอน คาเฟอีน และแอลกอฮอล์ซึ่งกระตุ้นระบบประสาทอัตโนมัติ',
        'พูดคุยแลกเปลี่ยนความรู้สึกกับคนใกล้ชิดที่ไว้ใจได้',
      ],
    };
  }
  if (totalScore <= 10) {
    return {
      level: 'มีอาการแพนิคระดับเริ่มต้น',
      shortLabel: 'รุนแรงน้อย',
      rangeLabel: '8–10 คะแนน',
      emoji: '💛',
      headline: 'มีอาการแพนิคระดับเริ่มต้น ควรวางแผนดูแลอย่างจริงจัง',
      summary:
        'อาการแพนิคหรือความกังวลว่าจะเกิดอาการซ้ำเริ่มชัดเจนขึ้น อาจรบกวนสมาธิหรือความมั่นใจในบางสถานการณ์ แนะนำให้ฝึกเทคนิค Grounding และพิจารณาปรึกษาผู้เชี่ยวชาญ',
      accentHex: '#F59E0B',
      bgClass: 'bg-amber-50',
      borderClass: 'border-amber-200',
      textClass: 'text-amber-900',
      needsMedicalCare: false,
      recommendations: [
        'ใช้เทคนิค 5-4-3-2-1 Grounding ดึงสติกลับมาอยู่กับปัจจุบันเมื่อเริ่มรู้สึกใจสั่นหรือหายใจไม่อิ่ม',
        'เตือนตนเองว่าอาการทางกายจากแพนิคจะค่อยๆ ลดลงภายใน 10–20 นาทีและไม่เป็นอันตรายถึงชีวิต',
        'หลีกเลี่ยงการเร่งหลีกเลี่ยงทุกสถานที่ทันที ค่อยๆ เผชิญอย่างปลอดภัยทีละน้อย',
        'สามารถขอรับคำปรึกษาเบื้องต้นจากนักจิตวิทยาหรือสายด่วนสุขภาพจิต 1323 ได้ฟรี',
      ],
    };
  }
  if (totalScore <= 15) {
    return {
      level: 'อาการส่งผลต่อการใช้ชีวิต',
      shortLabel: 'รุนแรงปานกลาง',
      rangeLabel: '11–15 คะแนน',
      emoji: '🧡',
      headline: 'อาการส่งผลต่อการทำงานและการใช้ชีวิตประจำวัน',
      summary:
        'อาการแพนิคและความกังวลส่งผลกระทบต่อกิจวัตร การงาน หรือสังคมในระดับปานกลาง การพบแพทย์หรือนักจิตบำบัดจะช่วยให้ฟื้นตัวได้อย่างตรงจุดและรวดเร็วขึ้น',
      accentHex: '#EC4899',
      bgClass: 'bg-pink-50',
      borderClass: 'border-pink-200',
      textClass: 'text-pink-900',
      needsMedicalCare: true,
      recommendations: [
        'แนะนำให้เข้ารับการประเมินและปรึกษาจิตแพทย์หรือนักจิตวิทยาคลินิก (เช่น การทำ CBT)',
        'นำผลคะแนนและประวัติย้อนหลังจากระบบนี้ไปแสดงต่อแพทย์เพื่อประกอบการวางแผนดูแล',
        'ฝึกผ่อนคลายกล้ามเนื้อและควบคุมจังหวะการหายใจอย่างสม่ำเสมอทุกวัน',
        'ติดต่อสายด่วนสุขภาพจิต 1323 (ตลอด 24 ชั่วโมง) หากต้องการผู้รับฟังหรือคำแนะนำเร่งด่วน',
      ],
    };
  }
  return {
    level: 'อาการรุนแรงมาก',
    shortLabel: 'รุนแรงมาก',
    rangeLabel: '16–28 คะแนน',
    emoji: '❤️‍🩹',
    headline: 'อาการอยู่ในระดับรุนแรงมาก ควรพบแพทย์ผู้เชี่ยวชาญโดยเร็ว',
    summary:
      'คะแนนรวมบ่งชี้ว่าอาการแพนิครบกวนการดำเนินชีวิต การทำงาน และสังคมอย่างมาก โรคแพนิคสามารถรักษาให้ดีขึ้นได้อย่างมีประสิทธิภาพด้วยความช่วยเหลือจากทีมแพทย์',
    accentHex: '#E11D48',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-200',
    textClass: 'text-rose-900',
    needsMedicalCare: true,
    recommendations: [
      'ควรนัดพบจิตแพทย์หรือแพทย์ประจำโรงพยาบาลใกล้บ้านเพื่อรับการตรวจประเมินและการรักษาที่เหมาะสม',
      'อย่าเผชิญความรู้สึกหนักใจเพียงลำพัง แจ้งครอบครัวหรือผู้ใกล้ชิดให้ช่วยดูแลและพาไปพบแพทย์',
      'หากมีอาการตื่นตระหนกรุนแรงฉับพลัน โทรปรึกษาสายด่วนสุขภาพจิต 1323 หรือศูนย์นเรนทร 1669',
      'บันทึกคะแนนและประวัติในระบบนี้เพื่อติดตามผลการรักษาควบคู่กับแพทย์อย่างต่อเนื่อง',
    ],
  };
}
