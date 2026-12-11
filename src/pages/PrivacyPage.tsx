import { CameraOff, LockKeyhole, Server, ShieldCheck, Trash2 } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { BackButton, Badge, Card } from '../components/ui';
import { common } from '../i18n';

interface Block { en: string; ar: string }

const sections: Array<{ id: string; title: Block; icon: typeof ShieldCheck; body: Block[] }> = [
  {
    id: 'summary',
    title: { en: 'The short version', ar: 'النسخة المختصرة' },
    icon: ShieldCheck,
    body: [
      { en: 'Focus Buddy is built around privacy. Your study room is private, your camera is optional, and nothing is shared unless you explicitly opt in.', ar: 'فوكس بادي مبني على الخصوصية. غرفة مذاكرتك خاصة، والكاميرا اختيارية، ومفيش حاجة تتشارك إلا لو اختارت أنت.' },
      { en: 'Focus Buddy uses a real Node backend: passwords are hashed with scrypt on the server and a signed HttpOnly cookie keeps you signed in for 20 hours. Your notes and camera frames never leave this device.', ar: 'فوكس بادي بيستخدم خادم حقيقي: كلمات السر بتتشفّر على الخادم، وكوكي آمن بيحافظ على دخولك 20 ساعة. ملاحظاتك وصور الكاميرا مش بتخرج من جهازك.' },
    ],
  },
  {
    id: 'what-we-store',
    title: { en: 'What is stored', ar: 'إيه اللي بيتخزن' },
    icon: LockKeyhole,
    body: [
      { en: 'On the server: a scrypt password hash, a one-time recovery-code hash, your display name and optional real name, college and preferences, and the minimum session metadata needed for honest progress and leaderboards. Sign-in is a signed HttpOnly cookie, never browser storage.', ar: 'على الخادم: كلمة سر مشفرة، ورمز استعادة لمرة واحدة، واسمك المعروض واسمك الحقيقي الاختياري، والكلية وتفضيلاتك، والحد الأدنى من بيانات الجلسات اللازمة للتقدم والترتيب. الدخول بكوكي آمن مش في تخزين المتصفح.' },
      { en: 'In this browser only: your private notes, activity corrections, timer state, camera preference and visual settings. Camera frames are processed locally and are never sent to the server.', ar: 'في المتصفح بس: ملاحظاتك الخاصة، وتصحيحات التصنيف، حالة المؤقت، إعدادات الكاميرا والإعدادات الشكلية. صور الكاميرا بتتعمل محليًا ومش بتبعت للخادم.' },
    ],
  },
  {
    id: 'camera',
    title: { en: 'Camera and local processing', ar: 'الكاميرا والمعالجة المحلية' },
    icon: CameraOff,
    body: [
      { en: 'The camera is off by default. It starts only when you press Enable. A clear active indicator and a Stop button are always visible while it runs, and stopping releases the camera track immediately.', ar: 'الكاميرا مطفية افتراضيًا. بتشتغل بس لما تضغط «تفعيل». مؤشر واضح وزر إيقاف بيظهروا طول ما هي شغالة، ولما توقفها بتتحرر فورًا.' },
      { en: 'Frames are analysed on your own device with MediaPipe. They are not recorded, saved, uploaded, shared or used to build any identity database. No facial recognition, emotion detection, gender inference or gaze-based judgement is performed.', ar: 'الصور بتتحلل على جهازك بـ MediaPipe. مش بتتسجل أو تتخزن أو تترفع أو تتشارك، ومش بنبني منها قاعدة بيانات هوية. مفيش تعرف على وجوه، أو كشف مشاعر، أو استنتاج نوع، أو أحكام على نظرك.' },
      { en: 'Looking away, writing on paper, thinking, a head turn, a technical glitch or a disabled camera are never treated as proof of distraction. When evidence is weak the label is Unknown, and you can correct every label yourself.', ar: 'النظر بعيد، أو الكتابة على ورق، أو التفكير، أو ميلان الراس، أو مشكلة تقنية، أو إغلاق الكاميرا، مش دليل على التشتت. لو الدليل غير واضح التصنيف بيبقى «غير معروف»، وتقدر صحّح كل تصنيف بنفسك.' },
    ],
  },
  {
    id: 'sharing',
    title: { en: 'What is shared', ar: 'إيه اللي بيتشارك' },
    icon: Server,
    body: [
      { en: 'By default: nothing. The community presence preview is opt-in and stays in this browser; it shows a display name and college, plus a subject and start time only if you switch those on. Real names, emails, goals, notes, camera state and activity labels are never shared.', ar: 'افتراضيًا: ولا حاجة. معاينة الحضور في صفحة المجتمع اختيارية وبتفضل في المتصفح ده؛ بتعرض اسم معروض والكلية، ومعها المادة ووقت البدء لو انت فعلتهم. الاسم الحقيقي والإيميل والأهداف والملاحظات وحالة الكاميرا وتصنيفات النشاط مش بتتشارك أبدًا.' },
      { en: 'Presence older than two minutes disappears automatically, and you can leave at any time by turning visibility off. There are no fake users or simulated crowds. The optional leaderboard uses only completed planned sessions.', ar: 'الحضور الأقدم من دقيقتين بيختفي تلقائي، وتقدر تخرج في أي لحظة بإطفاء الظهور. مفيش مستخدمين وهميين أو تجمعات مزيفة. لوحة الترتيب الاختيارية بتعتمد على الجلسات المخططة اللي اكملت بس.' },
      { en: 'Group rooms are separate: you pick a subject, see only rooms for it, and chat is visible only to people inside that room. You can report, block, mute or leave at any time. Camera and microphone are never used. Screen sharing is optional, off by default and available only inside a joined group room: your browser chooses the screen, window or tab, only current members can watch, and stopping, leaving or browser-ended capture ends it immediately. The video travels peer-to-peer and is never uploaded, recorded or stored, and viewers cannot control your mouse or keyboard.', ar: 'غرف المجموعة منفصلة: تختار مادة، وتشوف غرفها بس، والمحادثة بتظهر للي داخل الغرفة بس. تقدر تبلّغ أو تحجب أو تكتم أو تخرج في أي وقت. مفيش كاميرا أو مايك. مشاركة الشاشة اختيارية ومطفية افتراضيًا ومتاحة بس داخل غرفة مجموعة انت داخلها: المتصفح هو اللي بيختار الشاشة أو النافذة أو التبويب، وأعضاء الغرفة الحاليين بس اللي يقدروا يشوفوا، والإيقاف أو الخروج أو انتهاء الالتقاط من المتصفح بيوقفها فورًا. الفيديو بيمشي من جهاز لجهاز ومش بيترفع أو يتسجّل أو يتخزّن، وحدش يقدر يتحكم في الماوس أو الكيبورد.' },
    ],
  },
  {
    id: 'your-control',
    title: { en: 'Your control', ar: 'تحكمك الكامل' },
    icon: Trash2,
    body: [
      { en: 'You can export your data as a JSON file, edit your profile, delete your account permanently from Profile, and log out immediately. Turning off voice, camera, animations or community visibility takes effect right away.', ar: 'تقدر تصدر بياناتك كملف JSON، وتعدّل بروفايلك، وتحذف حسابك نهائيًا من البروفايل، وتسجّل الخروج فورًا. إطفاء الصوت أو الكاميرا أو الحركات أو الظهور بيقع فورًا.' },
      { en: 'The Node backend is the live data store; the older Supabase SQL file is kept only for reference and is not used by this build. Setup details are in the README.', ar: 'خادم Node هو مخزن البيانات الفعلي؛ ملف Supabase القديم موجود للرجوع له بس ومش مستخدم في النسخة دي. تفاصيل التشغيل في README.' },
    ],
  },
];

export function PrivacyPage() {
  const { t, lang } = useApp();
  const text = (b: Block) => lang === 'ar' ? b.ar : b.en;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <BackButton className="mb-4" />
      <div className="mb-8">
        <Badge tone="primary" icon={<ShieldCheck size={13} />}>{t('Privacy first')}</Badge>
        <h1 className="mt-4 text-3xl font-black text-ink sm:text-4xl">{t('Privacy Policy')}</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">
          {t('Plain language, no dark patterns. Last updated: 2026-11-28.')}
        </p>
      </div>

      <div className="space-y-4">
        {sections.map(({ id, title, icon: Icon, body }) => (
          <Card key={id} className="p-6">
            <h2 className="flex items-center gap-2 text-lg font-black text-ink"><Icon size={19} className="text-primary" />{text(title)}</h2>
            <div className="mt-3 space-y-3">
              {body.map((paragraph, i) => <p key={i} className="text-sm leading-relaxed text-muted">{text(paragraph)}</p>)}
            </div>
          </Card>
        ))}
      </div>

      <Card tone="accent" className="mt-6 p-6">
        <h2 className="text-base font-black text-ink">{t('A note about this demo')}</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted">{t(common.demoHint)}</p>
      </Card>
    </div>
  );
}
