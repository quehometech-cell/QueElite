export const metadata = {
  title: "12-Week Online Strength & Nutrition Coaching",
  description: "Personalized online corrective strength, conditioning, and nutrition coaching for adults 35+ who want to rebuild strength and move with confidence.",
  alternates: { canonical: "/online-coaching" },
  openGraph: { title: "12-Week Strength & Nutrition Rebuild | Get Cha Right Fitness", description: "A structured 12-week online coaching program for adults 35+ who are ready to rebuild strength, movement confidence, and consistency.", url: "https://www.getcharightfitness.com/online-coaching", siteName: "Get Cha Right Fitness", type: "website" }
};

const bookingUrl = "https://calendly.com/quehometech/15-minute-program-walkthrough";

const phases = [
  ["01", "Rebuild", "Weeks 1–4", "Establish your starting point, build a training routine that fits your ability and equipment, and focus on movement quality, foundational strength, and sustainable nutrition habits."],
  ["02", "Strengthen", "Weeks 5–8", "Progress your strength work, refine technique, develop stability and conditioning, and adjust your plan based on your check-ins and performance."],
  ["03", "Perform", "Weeks 9–12", "Build on the progress you have made, review your strength and consistency, and leave with a practical plan for what comes next."]
];

const deliverables = [
  "Initial coaching assessment covering goals, training history, equipment, schedule, and movement considerations",
  "Individualized 12-week strength and conditioning program",
  "Progressive weekly workouts with exercise demonstrations",
  "Personalized nutrition coaching, targets, meal structure, and habit guidance",
  "Weekly check-ins and practical program adjustments",
  "Video form reviews and direct coaching support",
  "Private client portal for workouts, videos, nutrition tracking, assignments, and progress",
  "Starting, midpoint, and final progress reviews"
];

const faqs = [
  ["Do I need a gym membership?", "No. Your program is designed around the equipment and training environment available to you. We will discuss that during your initial assessment."],
  ["Is this physical therapy or injury rehabilitation?", "No. This is fitness coaching, not medical care, physical therapy, diagnosis, or treatment. If you have an active injury or medical concern, get guidance from an appropriate healthcare professional before beginning exercise."],
  ["Will this guarantee that my pain goes away?", "No. Individual results vary, and no pain-relief outcome is promised. The coaching focuses on appropriate exercise selection, progressive strength, movement quality, and confidence. We do not diagnose or treat pain."],
  ["How much support do I receive?", "You receive weekly check-ins, program adjustments, form feedback, and direct coaching support throughout the 12 weeks."],
  ["What happens after 12 weeks?", "You will review your progress with Que and discuss a practical next step based on your goals and results. Continuing coaching is optional."]
];

export default function OnlineCoaching() {
  return <main className="online-page">
    <header className="online-header">
      <a className="online-brand" href="/"><b>G</b><span>GET CHA RIGHT<small>FITNESS</small></span></a>
      <nav aria-label="Main navigation"><a href="/services">Coaching</a><a href="/pricing">Pricing</a><a href="/about">Meet Que</a></nav>
      <a className="online-header-cta" href={bookingUrl} target="_blank" rel="noopener noreferrer">Book your free call ↗</a>
    </header>

    <section className="online-hero">
      <div className="online-hero-inner">
        <div className="online-copy">
          <div className="eyebrow"><span></span> 12-WEEK ONLINE COACHING · ADULTS 35+</div>
          <h1>You’re not too old to get strong. <em>You need a better way to train.</em></h1>
          <p className="lead">If you feel weaker than you used to, struggle to stay consistent, or are unsure how to train around movement limitations, you do not need another generic workout plan. You need coaching built around your starting point.</p>
          <div className="hero-actions"><a className="button button-gold" href={bookingUrl} target="_blank" rel="noopener noreferrer">Book your free 15-minute strategy call <span>↗</span></a></div>
          <div className="proof"><strong>10 YEARS COACHING EXPERIENCE</strong><span>5 years U.S. Army fitness leadership · 5 years civilian coaching</span></div>
        </div>
        <aside className="hero-card">
          <div className="hero-card-label">THE 12-WEEK REBUILD</div>
          <div className="hero-card-number">12<span>WEEKS</span></div>
          <p>Individualized strength, conditioning, nutrition coaching, and accountability.</p>
          <div className="hero-card-rule"></div>
          <div className="hero-card-bottom"><span>ONLINE</span><span>COACH-LED</span><span>PERSONALIZED</span></div>
        </aside>
      </div>
      <div className="hero-foot"><span>BUILT AROUND YOUR CURRENT ABILITY</span><span>01 / 03</span></div>
    </section>

    <section className="intro-section">
      <div><div className="section-kicker">THIS IS FOR YOU IF</div><h2>You want to feel capable in your body <em>again.</em></h2></div>
      <div className="intro-copy"><p>This program is designed for busy adults 35+, former athletes, and people returning to exercise who want to rebuild strength without blindly pushing through every limitation.</p><ul><li>You do not feel as strong or athletic as you used to.</li><li>You have recurring aches or movement concerns and need smarter exercise choices.</li><li>You are tired of starting over with generic plans.</li><li>You want real coaching, accountability, and a plan that adapts as you progress.</li></ul></div>
    </section>

    <section className="approach-section">
      <div className="section-kicker">THE COACHING APPROACH</div>
      <h2>Strength built with a plan.<br/><em>Progress built with consistency.</em></h2>
      <div className="approach-grid">
        <article><span>01</span><h3>Start with your baseline</h3><p>We discuss your goals, training history, schedule, equipment, and movement considerations before building your plan.</p></article>
        <article><span>02</span><h3>Train with purpose</h3><p>Your workouts are selected and progressed around your current ability, not a one-size-fits-all template.</p></article>
        <article><span>03</span><h3>Review and adjust</h3><p>Weekly check-ins and form feedback help keep your training practical, accountable, and moving forward.</p></article>
      </div>
    </section>

    <section className="roadmap-section">
      <div className="section-kicker">YOUR 12-WEEK ROADMAP</div>
      <h2>Three phases.<br/><em>One clear direction.</em></h2>
      <div className="phase-grid">{phases.map(([n,title,weeks,description])=><article key={n}><div className="phase-top"><span>{n}</span><small>{weeks}</small></div><h3>{title}</h3><p>{description}</p></article>)}</div>
    </section>

    <section className="included-section">
      <div className="included-copy"><div className="section-kicker">WHAT YOU GET</div><h2>Coaching that goes beyond <em>a PDF.</em></h2><p>You are not paying for a list of exercises. You are getting an individualized coaching process, ongoing feedback, and adjustments as you work through the program.</p><a className="text-cta" href={bookingUrl} target="_blank" rel="noopener noreferrer">Talk through the program ↗</a></div>
      <div className="included-list">{deliverables.map((item,i)=><div key={item}><span>✓</span><p>{item}</p></div>)}</div>
    </section>

    <section className="bonuses-section">
      <div className="section-kicker">TOOLS TO SUPPORT YOUR PROGRESS</div><h2>Included with your coaching.</h2>
      <div className="bonus-grid"><article><span>01</span><h3>Over-35 Strength Foundation Guide</h3><p>Practical principles for building a consistent strength routine as your needs and schedule change.</p></article><article><span>02</span><h3>Everyday Nutrition Blueprint</h3><p>Simple nutrition structure and habits to support training and your individual goals.</p></article><article><span>03</span><h3>Exercise Technique Library</h3><p>Demonstrations to help you understand your prescribed movements and review key technique points.</p></article></div>
    </section>

    <section className="coach-section">
      <div className="coach-mark">QK</div><div><div className="section-kicker">MEET YOUR COACH</div><h2>Military discipline.<br/><em>Individualized coaching.</em></h2><p>Que Kirby brings 10 years of coaching experience, including five years of U.S. Army fitness leadership and five years of civilian coaching. His credentials include Certified Personal Trainer, Strength & Conditioning Coach, Corrective Exercise Specialist, and Certified Nutritionist.</p><p>The approach is structured and practical: understand where you are, build a plan that fits, and progress with accountability.</p></div>
    </section>

    <section className="pricing-section" id="investment">
      <div className="section-kicker">YOUR INVESTMENT</div><h2>Make the next 12 weeks <em>count.</em></h2><p className="pricing-lead">A complete online coaching experience with individualized programming, nutrition guidance, and ongoing accountability.</p>
      <div className="price-card"><div><small>12-WEEK PAIN-FREE STRENGTH & NUTRITION REBUILD</small><div className="price">$997 <span>paid in full</span></div><p>Or 3 monthly payments of <strong>$349</strong> (total $1,047).</p></div><ul><li>Individualized 12-week training</li><li>Nutrition coaching and weekly check-ins</li><li>Form reviews and program adjustments</li><li>Private coaching portal and progress reviews</li><li>Three included coaching resources</li></ul><div className="enroll-actions"><a className="button button-gold" href="/join?package=12">Enroll now: $997 paid in full <span>↗</span></a><a className="button button-dark" href="/join?package=12-3pay">Enroll with 3 payments of $349 <span>↗</span></a></div><a className="call-link" href={bookingUrl} target="_blank" rel="noopener noreferrer">Have questions first? Book a free 15-minute strategy call ↗</a><p className="price-note">The call is a chance to discuss your goals, ask questions, and decide whether the program is a good fit. No obligation to enroll. On the 3-payment plan, your card is charged $349 today, then again 4 and 8 weeks later.</p></div>
      <p className="commitment-note"><strong>Coaching commitment:</strong> If you complete your agreed workouts, weekly check-ins, and progress reviews but feel the promised coaching support has fallen short, we will provide two additional weeks of coaching support at no charge. This is a service commitment, not a guarantee of pain relief or a specific physical result.</p>
    </section>

    <section className="faq-section"><div className="section-kicker">COMMON QUESTIONS</div><h2>Before you <em>get started.</em></h2><div className="faq-list">{faqs.map(([q,a])=><details key={q}><summary>{q}<span>＋</span></summary><p>{a}</p></details>)}</div></section>

    <section className="final-section"><div className="section-kicker">YOUR NEXT STEP</div><h2>Let’s build a plan<br/><em>that meets you where you are.</em></h2><p>Start with a free 15-minute conversation. Tell Que what you want to improve and get clear on whether the 12-week coaching program is right for you.</p><a className="button button-dark" href={bookingUrl} target="_blank" rel="noopener noreferrer">Book your free 15-minute strategy call ↗</a><small>No pressure. No generic pitch. Just a conversation about your goals.</small></section>

    <footer className="online-footer"><a className="online-brand" href="/"><b>G</b><span>GET CHA RIGHT<small>FITNESS</small></span></a><p>Online strength and nutrition coaching with Coach Que.</p><div><a href="/">Home</a><a href="/services">Coaching</a><a href="/pricing">Pricing</a><a href="/about">About</a><a href="/contact">Contact</a><a href="/login">Member login</a></div><small>© {new Date().getFullYear()} Get Cha Right Fitness</small></footer>

    <style>{`
      .online-page{--gold:#d8a91b;--ink:#17212f;--muted:#667085;--paper:#f6f7f9;--line:#e4e7ec;background:var(--paper);color:var(--ink);font-family:Arial,Helvetica,sans-serif;overflow:hidden}.online-page *{box-sizing:border-box}.online-header{min-height:76px;padding:12px clamp(20px,5vw,76px);display:flex;align-items:center;justify-content:space-between;gap:22px;background:#fff;border-bottom:1px solid var(--line)}.online-brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:900;font-size:12px;letter-spacing:1.4px;white-space:nowrap}.online-brand b{display:grid;place-items:center;width:36px;height:36px;background:var(--gold);border-radius:50%;font-size:20px;color:#171714}.online-brand small{display:block;color:#96700e;font-size:9px;letter-spacing:3px;margin-top:3px}.online-header nav{display:flex;gap:24px}.online-header nav a,.online-footer div a{color:#475467;text-decoration:none;font-size:12px;font-weight:700}.online-header-cta{background:var(--gold);color:#171714;padding:13px 17px;border-radius:4px;text-decoration:none;font-size:12px;font-weight:900}.online-hero{background:#182230;color:#fff;padding:clamp(62px,8vw,108px) clamp(20px,7vw,100px) 25px}.online-hero-inner{max-width:1200px;margin:auto;display:grid;grid-template-columns:1.2fr .8fr;gap:60px;align-items:center;min-height:430px}.online-copy{max-width:720px}.eyebrow,.section-kicker{font-size:10px;font-weight:900;letter-spacing:2px;color:var(--gold)}.eyebrow{display:flex;align-items:center;gap:10px}.eyebrow span{width:28px;height:1px;background:var(--gold)}.online-hero h1{font-size:clamp(43px,6.5vw,78px);line-height:1.02;letter-spacing:-3.2px;margin:25px 0 20px}.online-hero h1 em,.intro-section h2 em,.approach-section h2 em,.roadmap-section h2 em,.included-copy h2 em,.coach-section h2 em,.pricing-section h2 em,.faq-section h2 em,.final-section h2 em{font-style:normal;color:var(--gold)}.online-copy .lead{max-width:650px;color:#d0d5dd;font-size:17px;line-height:1.8}.button{display:inline-flex;align-items:center;justify-content:center;gap:16px;min-height:54px;padding:0 22px;border-radius:4px;text-decoration:none;font-size:13px;font-weight:900}.button-gold{background:var(--gold);color:#171714}.button-dark{background:#182230;color:#fff}.proof{display:grid;gap:7px;margin-top:34px;color:#aab2bf;font-size:11px}.proof strong{color:#fff;letter-spacing:1.3px;font-size:10px}.hero-card{background:#fff;color:var(--ink);padding:35px;max-width:390px;width:100%;justify-self:end;box-shadow:0 24px 65px rgba(0,0,0,.2)}.hero-card-label{font-size:10px;font-weight:900;letter-spacing:1.6px;color:#7b611d}.hero-card-number{font-size:clamp(80px,10vw,120px);font-weight:900;line-height:1;letter-spacing:-7px;margin:24px 0 12px}.hero-card-number span{font-size:13px;letter-spacing:2px;margin-left:12px;color:#8a6b18}.hero-card p{font-size:15px;line-height:1.7;color:#596579}.hero-card-rule{height:1px;background:var(--line);margin:26px 0}.hero-card-bottom{display:flex;justify-content:space-between;gap:8px;font-size:9px;font-weight:900;letter-spacing:1px;color:#667085}.hero-foot{max-width:1200px;margin:50px auto 0;padding-top:17px;border-top:1px solid #394352;display:flex;justify-content:space-between;color:#aab2bf;font-size:9px;letter-spacing:1.5px}.intro-section,.included-section,.coach-section{max-width:1120px;margin:auto;padding:90px 24px;display:grid;grid-template-columns:.9fr 1.1fr;gap:70px}.intro-section h2,.approach-section h2,.roadmap-section h2,.included-copy h2,.coach-section h2,.pricing-section h2,.faq-section h2,.final-section h2{font-size:clamp(34px,5vw,54px);line-height:1.08;letter-spacing:-2px;margin:17px 0}.intro-section h2 em,.included-copy h2 em{color:#a47b10}.intro-copy p,.included-copy>p,.coach-section p{color:#596579;font-size:15px;line-height:1.8}.intro-copy ul{padding-left:20px;color:#344054;line-height:2.1;font-size:14px}.approach-section,.bonuses-section{background:#fff;padding:85px 24px}.approach-section>*,.bonuses-section>*{max-width:1120px;margin-left:auto;margin-right:auto}.approach-section h2 em,.roadmap-section h2 em,.pricing-section h2 em,.faq-section h2 em{color:#a47b10}.approach-grid,.phase-grid,.bonus-grid{max-width:1120px;margin:45px auto 0;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.approach-grid article,.phase-grid article,.bonus-grid article{padding:25px;border:1px solid var(--line);background:#fff}.approach-grid article>span,.bonus-grid article>span{font-size:11px;font-weight:900;color:#a47b10}.approach-grid h3,.phase-grid h3,.bonus-grid h3{font-size:19px;margin:25px 0 10px}.approach-grid p,.phase-grid p,.bonus-grid p{font-size:13px;line-height:1.8;color:#667085}.roadmap-section{max-width:1120px;margin:auto;padding:90px 24px}.phase-grid article{background:#fff}.phase-top{display:flex;justify-content:space-between;align-items:center;color:#a47b10;font-weight:900}.phase-top small{color:#667085;font-weight:700}.phase-grid h3{font-size:27px;margin-top:34px}.included-section{align-items:start}.included-copy h2{max-width:440px}.text-cta{display:inline-block;margin-top:18px;color:#75570c;text-decoration:none;font-size:13px;font-weight:900}.included-list{background:#fff;border:1px solid var(--line);padding:12px 26px}.included-list>div{display:flex;gap:14px;align-items:flex-start;border-bottom:1px solid var(--line);padding:15px 0}.included-list>div:last-child{border:0}.included-list span{color:#9b7410;font-weight:900}.included-list p{margin:0;color:#344054;font-size:13px;line-height:1.7}.bonuses-section h2{font-size:clamp(30px,4vw,42px);margin-top:15px}.bonus-grid article{background:#f9fafb}.bonus-grid h3{margin-top:18px}.coach-section{align-items:center}.coach-mark{display:grid;place-items:center;min-height:260px;background:#182230;color:var(--gold);font-size:76px;font-weight:900;letter-spacing:-5px}.coach-section h2 em{color:#a47b10}.pricing-section{background:#182230;color:#fff;padding:90px 24px;text-align:center}.pricing-section h2 em{color:var(--gold)}.pricing-lead{max-width:650px;margin:0 auto;color:#cbd2dc;font-size:15px;line-height:1.8}.price-card{max-width:760px;margin:40px auto 0;background:#fff;color:var(--ink);padding:36px;text-align:left;display:grid;grid-template-columns:1fr 1fr;gap:20px 35px}.price-card>div>small{font-size:10px;font-weight:900;letter-spacing:1.2px;color:#7b611d}.price{font-size:60px;letter-spacing:-3px;font-weight:900;margin:12px 0}.price span{font-size:12px;letter-spacing:0;color:#667085;font-weight:500}.price-card>div>p{font-size:13px;color:#667085}.price-card ul{padding-left:20px;color:#344054;font-size:13px;line-height:2}.price-card .button{grid-column:1/-1;justify-self:center}.price-note{grid-column:1/-1;text-align:center;color:#667085;font-size:11px;line-height:1.7;margin:0}.commitment-note{max-width:760px;margin:28px auto 0;color:#cbd2dc;font-size:12px;line-height:1.8}.faq-section{max-width:900px;margin:auto;padding:90px 24px}.faq-list{margin-top:32px}.faq-list details{border-bottom:1px solid var(--line);padding:19px 0}.faq-list summary{display:flex;justify-content:space-between;gap:20px;cursor:pointer;list-style:none;font-size:15px;font-weight:800}.faq-list summary::-webkit-details-marker{display:none}.faq-list summary span{color:#9b7410}.faq-list details p{max-width:760px;color:#667085;font-size:13px;line-height:1.8}.final-section{text-align:center;background:#e9edf2;padding:85px 24px}.final-section h2 em{color:#9a7418}.final-section>p{max-width:620px;margin:0 auto 25px;color:#596579;font-size:15px;line-height:1.8}.final-section small{display:block;color:#667085;font-size:11px;margin-top:17px}.online-footer{background:#fff;border-top:1px solid var(--line);padding:28px clamp(20px,5vw,76px);display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}.online-footer p,.online-footer>small{color:#667085;font-size:11px}.online-footer div{display:flex;gap:16px;flex-wrap:wrap}
      body:has(.online-page){padding-bottom:0!important}body:has(.online-page) .site-action-bar{display:none!important}\n      @media(max-width:800px){.online-hero-inner{grid-template-columns:1fr;gap:35px}.hero-card{justify-self:start;max-width:100%}.intro-section,.included-section,.coach-section{grid-template-columns:1fr;gap:28px}.approach-grid,.phase-grid,.bonus-grid{grid-template-columns:1fr 1fr}.coach-mark{min-height:180px}.price-card{grid-template-columns:1fr}.price-card .button,.price-note{grid-column:auto}}
      @media(max-width:580px){.online-header{flex-wrap:wrap}.online-header nav{order:3;width:100%;justify-content:space-between;border-top:1px solid var(--line);padding-top:12px}.online-header nav a{font-size:11px}.online-header-cta{font-size:10px;padding:11px}.online-hero h1{letter-spacing:-2px}.online-hero-inner{min-height:0}.approach-grid,.phase-grid,.bonus-grid{grid-template-columns:1fr}.intro-section,.included-section,.coach-section{padding:65px 20px}.approach-section,.roadmap-section,.bonuses-section,.faq-section{padding:65px 20px}.price-card{padding:25px}.online-footer{display:grid;grid-template-columns:1fr}.online-footer div{gap:13px}}
    .enroll-actions{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:10px;justify-content:center}.enroll-actions .button{grid-column:auto;justify-self:auto}.call-link{grid-column:1/-1;justify-self:center;color:#7b611d;font-size:13px;font-weight:900;text-decoration:none;border-bottom:1px solid #d6c48c;padding-bottom:4px}@media(max-width:640px){.enroll-actions .button{width:100%}}
`}</style>
  </main>;
}
