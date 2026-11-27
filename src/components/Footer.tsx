export function Footer() {
  return (
    <footer className="mt-16 border-t border-emerald-950/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-sm font-semibold text-emerald-950">
              พัฒนาโดย รหัสนักศึกษา MRS 043 นางสาวอมรรัตน์ ตุ้ยทัง และ รหัสนักศึกษา MRS 035 นางสาวศิริรัตน ศรีแก้ว
            </p>
            <p className="mt-1 text-xs text-emerald-950/65">
              เว็บแอปพลิเคชันประเมินความรุนแรงโรคแพนิค (PDSS — Panic Disorder Severity Scale) · ข้อมูลสุขภาพจัดเก็บอย่างปลอดภัย
            </p>
          </div>
          <div className="text-xs text-emerald-950/65 md:text-right">
            <p>ผลประเมินใช้เพื่อคัดกรองเบื้องต้น ไม่ใช่การวินิจฉัยทางการแพทย์</p>
            <p className="mt-0.5 font-medium text-pink-700 tabular-nums">
              สายด่วนสุขภาพจิต กรมสุขภาพจิต โทร. 1323 (ตลอด 24 ชั่วโมง)
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
