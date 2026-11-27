import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import {
  DepartmentRole,
  GlobalRole,
  PrismaClient,
  QuestionStatus,
  RevisionStatus,
} from '../generated/prisma/client.js';
import { hashPasswordAsync } from '../common/crypto/password.js';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://postgres:safin33221@localhost:5432/diploma_career_guide?schema=public';

const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function seed() {
  console.log('--- Starting Idempotent DCG V1 Seed ---');

  // 1. Provision Users & Staff
  const adminPasswordHash = await hashPasswordAsync('Admin@123456');
  const deptAdminPasswordHash = await hashPasswordAsync('DeptAdmin@123456');
  const mentorPasswordHash = await hashPasswordAsync('Mentor@123456');
  const moderatorPasswordHash = await hashPasswordAsync('Moderator@123456');
  const studentPasswordHash = await hashPasswordAsync('Student@123456');

  const admin = await prisma.user.upsert({
    where: { email: 'admin@dcg.local' },
    update: {
      name: 'সাকিব চৌধুরী (Platform Admin)',
      globalRole: GlobalRole.PLATFORM_ADMIN,
      passwordHash: adminPasswordHash,
      isActive: true,
    },
    create: {
      email: 'admin@dcg.local',
      name: 'সাকিব চৌধুরী (Platform Admin)',
      globalRole: GlobalRole.PLATFORM_ADMIN,
      passwordHash: adminPasswordHash,
      isActive: true,
    },
  });

  const deptAdmin = await prisma.user.upsert({
    where: { email: 'deptadmin.cse@dcg.local' },
    update: {
      name: 'তানভীর আহমেদ (Dept Admin - CSE)',
      globalRole: GlobalRole.STUDENT,
      passwordHash: deptAdminPasswordHash,
      isActive: true,
    },
    create: {
      email: 'deptadmin.cse@dcg.local',
      name: 'তানভীর আহমেদ (Dept Admin - CSE)',
      globalRole: GlobalRole.STUDENT,
      passwordHash: deptAdminPasswordHash,
      isActive: true,
    },
  });

  const mentor = await prisma.user.upsert({
    where: { email: 'mentor.cse@dcg.local' },
    update: {
      name: 'আরিফুল ইসলাম (Senior Software Engineer)',
      bio: 'সফটওয়্যার ইঞ্জিনিয়ার, সাবেক পলিটেকনিক গ্র্যাজুয়েট। ৫+ বছরের ওয়েব ও মোবাইল অ্যাপ্লিকেশন ডেভেলপমেন্ট অভিজ্ঞতা।',
      globalRole: GlobalRole.STUDENT,
      passwordHash: mentorPasswordHash,
      isActive: true,
    },
    create: {
      email: 'mentor.cse@dcg.local',
      name: 'আরিফুল ইসলাম (Senior Software Engineer)',
      bio: 'সফটওয়্যার ইঞ্জিনিয়ার, সাবেক পলিটেকনিক গ্র্যাজুয়েট। ৫+ বছরের ওয়েব ও মোবাইল অ্যাপ্লিকেশন ডেভেলপমেন্ট অভিজ্ঞতা।',
      globalRole: GlobalRole.STUDENT,
      passwordHash: mentorPasswordHash,
      isActive: true,
    },
  });

  const moderator = await prisma.user.upsert({
    where: { email: 'moderator.cse@dcg.local' },
    update: {
      name: 'নাসরিন আক্তার (Community Moderator)',
      globalRole: GlobalRole.STUDENT,
      passwordHash: moderatorPasswordHash,
      isActive: true,
    },
    create: {
      email: 'moderator.cse@dcg.local',
      name: 'নাসরিন আক্তার (Community Moderator)',
      globalRole: GlobalRole.STUDENT,
      passwordHash: moderatorPasswordHash,
      isActive: true,
    },
  });

  const student = await prisma.user.upsert({
    where: { email: 'student@dcg.local' },
    update: {
      name: 'রাকিবুল হাসান (ডিপ্লোমা ৪র্থ পর্ব)',
      bio: 'কম্পিউটার টেকনোলজি শিক্ষার্থী, ঢাকা পলিটেকনিক ইনস্টিটিউট। ফ্রন্টএন্ড ও ফুলস্ট্যাক ওয়েব ডেভেলপমেন্টে আগ্রহী।',
      instituteName: 'ঢাকা পলিটেকনিক ইনস্টিটিউট',
      semester: '৪র্থ পর্ব',
      githubUrl: 'https://github.com/rakibul-student',
      isPortfolioPublic: true,
      globalRole: GlobalRole.STUDENT,
      passwordHash: studentPasswordHash,
      isActive: true,
    },
    create: {
      email: 'student@dcg.local',
      name: 'রাকিবুল হাসান (ডিপ্লোমা ৪র্থ পর্ব)',
      bio: 'কম্পিউটার টেকনোলজি শিক্ষার্থী, ঢাকা পলিটেকনিক ইনস্টিটিউট। ফ্রন্টএন্ড ও ফুলস্ট্যাক ওয়েব ডেভেলপমেন্টে আগ্রহী।',
      instituteName: 'ঢাকা পলিটেকনিক ইনস্টিটিউট',
      semester: '৪র্থ পর্ব',
      githubUrl: 'https://github.com/rakibul-student',
      isPortfolioPublic: true,
      globalRole: GlobalRole.STUDENT,
      passwordHash: studentPasswordHash,
      isActive: true,
    },
  });

  console.log('✓ Users provisioned successfully');

  // 2. Provision Department (Computer Technology)
  const computerDept = await prisma.department.upsert({
    where: { slug: 'computer' },
    update: {
      name: 'কম্পিউটার টেকনোলজি (Computer Technology)',
      code: 'CSE',
      description:
        'বাংলাদেশ কারিগরি শিক্ষা বোর্ডের (BTEB) কম্পিউটার টেকনোলজি ডিপ্লোমা শিক্ষার্থীদের জন্য ক্যারিয়ার গাইডলাইন, রোডম্যাপ ও মেন্টরশিপ।',
      isPublished: true,
    },
    create: {
      name: 'কম্পিউটার টেকনোলজি (Computer Technology)',
      slug: 'computer',
      code: 'CSE',
      description:
        'বাংলাদেশ কারিগরি শিক্ষা বোর্ডের (BTEB) কম্পিউটার টেকনোলজি ডিপ্লোমা শিক্ষার্থীদের জন্য ক্যারিয়ার গাইডলাইন, রোডম্যাপ ও মেন্টরশিপ।',
      isPublished: true,
    },
  });

  console.log(`✓ Department ready: ${computerDept.name} (${computerDept.slug})`);

  // 3. Provision Department Memberships
  await prisma.membership.upsert({
    where: {
      userId_departmentId_role: {
        userId: deptAdmin.id,
        departmentId: computerDept.id,
        role: DepartmentRole.DEPARTMENT_ADMIN,
      },
    },
    update: {},
    create: {
      userId: deptAdmin.id,
      departmentId: computerDept.id,
      role: DepartmentRole.DEPARTMENT_ADMIN,
      expertise: 'Curriculum & Department Coordination',
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_departmentId_role: {
        userId: mentor.id,
        departmentId: computerDept.id,
        role: DepartmentRole.MENTOR,
      },
    },
    update: {
      expertise: 'Full-Stack Web & Mobile App Architecture',
    },
    create: {
      userId: mentor.id,
      departmentId: computerDept.id,
      role: DepartmentRole.MENTOR,
      expertise: 'Full-Stack Web & Mobile App Architecture',
    },
  });

  await prisma.membership.upsert({
    where: {
      userId_departmentId_role: {
        userId: moderator.id,
        departmentId: computerDept.id,
        role: DepartmentRole.MODERATOR,
      },
    },
    update: {},
    create: {
      userId: moderator.id,
      departmentId: computerDept.id,
      role: DepartmentRole.MODERATOR,
      expertise: 'Community Guidelines & Student Triage',
    },
  });

  console.log('✓ Department staff memberships provisioned');

  // 4. Seed Tracks & Published Guide Revisions
  const tracksData = [
    {
      slug: 'web-development',
      title: 'ওয়েব ডেভেলপমেন্ট (Web Development)',
      summary:
        'ওয়েবসাইট ও আধুনিক ওয়েব অ্যাপ্লিকেশনের ইউজার ইন্টারফেস এবং ব্যাকএন্ড সার্ভিস তৈরি ও পরিচালনা।',
      dailyWork:
        'Figma ডিজাইন দেখে রেসপন্সিভ UI কোড করা, REST API ইন্টিগ্রেশন, ডাটাবেস কোয়েরি লেখা ও বাগ ফিক্সিং।',
      entryRole: 'জুনিয়র ফ্রন্টএন্ড / ফুলস্ট্যাক ওয়েব ডেভেলপার',
      requiredTools: 'VS Code, Git, GitHub, Chrome DevTools, Node.js, Postman',
      salaryRange: '২০,০০০ - ৩৫,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
      taskTitle: 'ব্যক্তিগত রেসপন্সিভ পোর্টফোলিও বা বায়ো পেজ তৈরি করুন',
      taskDescription:
        'HTML5 ও আধুনিক CSS (বা Tailwind) ব্যবহার করে নিজের পরিচিতি, শিক্ষাগত যোগ্যতা (পলিটেকনিক ইনস্টিটিউট), প্রযুক্তিগত দক্ষতা ও ৩টি প্রজেক্টের কার্ড সংবলিত একটি পূর্ণাঙ্গ রেসপন্সিভ পোর্টফোলিও সাইট তৈরি করুন।',
      taskVerificationCriteria:
        '১. সাইটটি মোবাইল (360px) ও ডেস্কটপ উভয় ডিভাইসে কোনো হরিজন্টাল স্ক্রল ছাড়াই লোড হতে হবে।\n২. নিজের অন্তত ৩টি ডিপ্লোমা প্রজেক্টের কার্ড ও কাজের স্ক্রিনশট থাকতে হবে।\n৩. গিটহাবে পুশ করে GitHub Pages অথবা Vercel-এ লাইভ হোস্ট থাকতে হবে।',
      portfolioOutcome:
        'একটি লাইভ হোস্টেড পোর্টফোলিও ওয়েবসাইট ও গিটহাব রিপোজিটরি লিংক, যা সরাসরি সিভিতে যুক্ত করতে পারবেন।',
      steps: [
        {
          stepKey: 'html-semantics',
          orderIndex: 1,
          title: 'HTML5 ও সিমান্টিক এলিমেন্টস',
          description:
            'হেডিং, প্যারাগ্রাফ, ফর্ম, টেবিল ও সিমান্টিক ট্যাগ (<main>, <section>, <article>) দিয়ে ক্লিন মার্কআপ তৈরি শিখুন।',
          estimatedHours: 8,
          resourceTitle: 'MDN Web Docs - HTML Basics (ফ্রি গাইড)',
          resourceUrl:
            'https://developer.mozilla.org/en-US/docs/Learn/Getting_started_with_the_web/HTML_basics',
        },
        {
          stepKey: 'css-responsive',
          orderIndex: 2,
          title: 'আধুনিক CSS3, Flexbox ও Responsive Grid',
          description:
            'CSS বক্স মডেল, Flexbox, CSS Grid এবং Media Query ব্যবহার করে মোবাইল-ফার্স্ট রেসপন্সিভ লেআউট তৈরি শিখুন।',
          estimatedHours: 14,
          resourceTitle: 'CSS-Tricks Complete Guide to Flexbox & Grid',
          resourceUrl: 'https://css-tricks.com/snippets/css/a-guide-to-flexbox/',
        },
        {
          stepKey: 'javascript-dom',
          orderIndex: 3,
          title: 'জাভাস্ক্রিপ্ট ফান্ডামেন্টালস ও DOM ম্যানিপুলেশন',
          description:
            'ভেরিয়েবল, ফাংশন, অ্যারে মেথড, ইভেন্ট লিসেনার ও Fetch API দিয়ে ডাটা ফেচিং এবং ডায়নামিক ইন্টারঅ্যাকশন তৈরি করুন।',
          estimatedHours: 20,
          resourceTitle: 'The Modern JavaScript Tutorial (javascript.info)',
          resourceUrl: 'https://javascript.info/',
        },
        {
          stepKey: 'git-collaboration',
          orderIndex: 4,
          title: 'গিট ও গিটহাব ভার্সন কন্ট্রোল',
          description:
            'git init, commit, branch, pull request এবং Vercel/GitHub Pages-এ ফ্রি ডিপ্লয়মেন্ট প্রক্রিয়া আয়ত্ত করুন।',
          estimatedHours: 6,
          resourceTitle: 'GitHub Skills Interactive Course (ফ্রি)',
          resourceUrl: 'https://skills.github.com/',
        },
        {
          stepKey: 'react-fundamentals',
          orderIndex: 5,
          title: 'React.js ও Next.js কম্পোনেন্ট আর্কিটেকচার',
          description:
            'JSX, Props, State, Hooks (useState, useEffect) ও আধুনিক App Router ভিত্তিক ওয়েব পেজ তৈরি করুন।',
          estimatedHours: 25,
          resourceTitle: 'Official React Documentation & Tutorials',
          resourceUrl: 'https://react.dev/learn',
        },
      ],
    },
    {
      slug: 'app-development',
      title: 'অ্যাপ ডেভেলপমেন্ট (App Development)',
      summary:
        'অ্যান্ড্রয়েড ও আইওএস প্ল্যাটফর্মের জন্য আধুনিক ও পারফরম্যান্ট ক্রস-প্ল্যাটফর্ম মোবাইল অ্যাপ তৈরি।',
      dailyWork:
        'মোবাইল স্ক্রিনের UI লেআউট তৈরি, ডিভাইস হার্ডওয়্যার (ক্যামেরা, স্টোরেজ) হ্যান্ডলিং, অফলাইন ক্যাশিং ও পুশ নোটিফিকেশন।',
      entryRole: 'জুনিয়র ফ্ল্যাটার / মোবাইল অ্যাপ ডেভেলপার',
      requiredTools: 'Android Studio, VS Code, Flutter SDK, Dart, Postman',
      salaryRange: '২২,০০০ - ৩৮,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
      taskTitle: 'একটি সিম্পল ডিপ্লোমা সিজিপিএ ক্যালকুলেটর অ্যাপ তৈরি করুন',
      taskDescription:
        'Flutter ব্যবহার করে ডিপ্লোমা সেমিস্টারভিত্তিক সিজিপিএ গণনার একটি ক্লিন মোবাইল অ্যাপ তৈরি করুন যাতে ব্যবহারকারী প্রতিটি সাবজেক্টের ক্রেডিট ও গ্রেড পয়েন্ট ইনপুট দিয়ে তাৎক্ষণিক রেজাল্ট দেখতে পারে।',
      taskVerificationCriteria:
        '১. স্টেট ম্যানেজমেন্ট সঠিকভাবে কাজ করতে হবে এবং সঠিক সূত্র অনুযায়ী ফলাফল দেখাতে হবে।\n২. অ্যান্ড্রয়েড এমুলেটর বা আসল স্মার্টফোনে সফলভাবে রান করতে হবে।\n৩. কোড গিটহাবে ক্লিন আর্কিটেকচারে আপলোড থাকতে হবে।',
      portfolioOutcome:
        'একটি ওয়ার্কিং অ্যান্ড্রয়েড APK ও গিটহাব সোর্স কোড রিপোজিটরি।',
      steps: [
        {
          stepKey: 'dart-basics',
          orderIndex: 1,
          title: 'Dart প্রোগ্রামিং ল্যাঙ্গুয়েজ বেসিকস',
          description:
            'Dart ভেরিয়েবল, কন্ট্রোল ফ্লো, অবজেক্ট ওরিয়েন্টেড প্রোগ্রামিং (OOP), Null Safety এবং কালেকশন আয়ত্ত করুন।',
          estimatedHours: 12,
          resourceTitle: 'Dart Official Language Tour',
          resourceUrl: 'https://dart.dev/guides/language/language-tour',
        },
        {
          stepKey: 'flutter-widgets',
          orderIndex: 2,
          title: 'Flutter উইজেট আর্কিটেকচার ও লেআউট',
          description:
            'StatelessWidget, StatefulWidget, Container, Row, Column, ListView ও কাস্টম উইজেট দিয়ে UI তৈরি শিখুন।',
          estimatedHours: 18,
          resourceTitle: 'Flutter Official Codelabs & Documentation',
          resourceUrl: 'https://docs.flutter.dev/get-started/codelab',
        },
        {
          stepKey: 'state-management',
          orderIndex: 3,
          title: 'স্টেট ম্যানেজমেন্ট (Provider / Riverpod)',
          description:
            'অ্যাপের ডাটা ফ্লো ম্যানেজ করা, স্ক্রিন রিরেন্ডারিং নিয়ন্ত্রণ এবং স্টেট শেয়ারিং শিখুন।',
          estimatedHours: 16,
          resourceTitle: 'Flutter State Management Guide',
          resourceUrl: 'https://docs.flutter.dev/data-and-backend/state-mgmt/intro',
        },
        {
          stepKey: 'api-localstorage',
          orderIndex: 4,
          title: 'REST API ইন্টিগ্রেশন ও লোকাল ডাটাবেস (Hive/SharedPreferences)',
          description:
            'http প্যাকেজ দিয়ে ব্যাকএন্ড API থেকে JSON ডাটা রিসিভ করা এবং অফলাইন ডাটা সেভ রাখা শিখুন।',
          estimatedHours: 14,
          resourceTitle: 'Networking & Persistence in Flutter',
          resourceUrl: 'https://docs.flutter.dev/cookbook/networking/fetch-data',
        },
      ],
    },
    {
      slug: 'networking',
      title: 'কম্পিউটার নেটওয়ার্কিং (Networking & System Admin)',
      summary:
        'এন্টারপ্রাইজ নেটওয়ার্ক আর্কিটেকচার, রাউটার-সুইচ কনফিগারেশন, সার্ভার সেটআপ ও ক্লাউড সিস্টেম মেইনটেন্যান্স।',
      dailyWork:
        'IP সাবনেটিং, VLAN সেটআপ, লিনাক্স সার্ভার কনফিগারেশন, ফায়ারওয়াল মনিটরিং ও কানেক্টিভিটি ট্রাবলশুটিং।',
      entryRole: 'নেটওয়ার্ক সাপোর্ট ইঞ্জিনিয়ার / জুনিয়র সিসঅ্যাডমিন',
      requiredTools:
        'Cisco Packet Tracer, Wireshark, Putty, VirtualBox, Ubuntu Server',
      salaryRange: '১৮,০০০ - ৩২,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
      taskTitle: 'একটি ৩-ডিপার্টমেন্ট অফিসের জন্য ল্যাব সাবনেট ও প্যাকেট ট্রেসার সিমুলেশন তৈরি করুন',
      taskDescription:
        'Cisco Packet Tracer-এ একটি প্রাতিষ্ঠানিক নেটওয়ার্ক তৈরি করুন যাতে ৩টি আলাদা ডিপার্টমেন্টের (অ্যাকাউন্টস, আইটি, এডমিন) জন্য আলাদা VLAN ও ইন্টার-ভিএলএএন রাউটিং সক্রিয় থাকে।',
      taskVerificationCriteria:
        '১. প্রতিটি ডিপার্টমেন্টের জন্য সঠিক VLSM সাবনেটিং টেবিল তৈরি।\n২. এক সাবনেট থেকে অন্য সাবনেটে ইন্টার-ভিএলএএন রাউটিং সাকসেসফুল পিং হতে হবে।\n৩. প্যাকেট ট্রেসার (.pkt) ফাইল ও আইপি প্ল্যানিং ডায়েরি তৈরি করা।',
      portfolioOutcome:
        'একটি কমপ্লিট নেটওয়ার্ক টপোলজি ডায়াগ্রাম, কনফিগারেশন স্ক্রিপ্ট ও টেস্ট রিপোর্ট।',
      steps: [
        {
          stepKey: 'networking-fundamentals',
          orderIndex: 1,
          title: 'নেটওয়ার্ক ফান্ডামেন্টালস ও OSI মডেল',
          description:
            'LAN, WAN, TCP/IP ও OSI ৭ লেয়ার মডেলের প্রোটোকল এবং তাদের কাজের পদ্ধতি শিখুন।',
          estimatedHours: 10,
          resourceTitle: 'Cisco Networking Academy Fundamentals',
          resourceUrl: 'https://www.netacad.com/',
        },
        {
          stepKey: 'ip-subnetting',
          orderIndex: 2,
          title: 'IPv4 অ্যাড্রেসিং ও VLSM সাবনেটিং মাস্টারক্লাস',
          description:
            'ক্লাসফুল ও ক্লাসলেস আইপি অ্যাড্রেসিং, সিআইডিআর (CIDR) নোটেশন ও সাবনেট ক্যালকুলেশন দক্ষভাবে শিখুন।',
          estimatedHours: 12,
          resourceTitle: 'Practical IP Subnetting Tutorial',
          resourceUrl: 'https://www.cisco.com/c/en/us/support/docs/ip/routing-information-protocol-rip/13788-3.html',
        },
        {
          stepKey: 'packet-tracer-vlan',
          orderIndex: 3,
          title: 'Cisco Packet Tracer, VLAN ও ইন্টার-ভিএলএএন রাউটিং',
          description:
            'সুইচে এক্সেস/ট্রাঙ্ক পোর্ট কনফিগারেশন, 802.1Q এনক্যাপসুলেশন ও রাউটার-অন-এ-স্টিক পদ্ধতি প্রয়োগ করুন।',
          estimatedHours: 16,
          resourceTitle: 'Packet Tracer Lab Exercises Guide',
          resourceUrl: 'https://skillsforall.com/course/getting-started-cisco-packet-tracer',
        },
        {
          stepKey: 'linux-server-admin',
          orderIndex: 4,
          title: 'লিনাক্স সার্ভার অ্যাডমিনিস্ট্রেশন (Ubuntu Server)',
          description:
            'লিনাক্স শেল কমান্ড, SSH রিমোট এক্সেস, ফাইল পারমিশন, UFW ফায়ারওয়াল ও বেসিক ডিএনএস সেটআপ।',
          estimatedHours: 14,
          resourceTitle: 'Linux Journey Interactive Guide',
          resourceUrl: 'https://linuxjourney.com/',
        },
      ],
    },
  ];

  for (const trackInfo of tracksData) {
    const track = await prisma.track.upsert({
      where: { slug: trackInfo.slug },
      update: {
        title: trackInfo.title,
        summary: trackInfo.summary,
        dailyWork: trackInfo.dailyWork,
        entryRole: trackInfo.entryRole,
        requiredTools: trackInfo.requiredTools,
        salaryRange: trackInfo.salaryRange,
        isPublished: true,
        departmentId: computerDept.id,
      },
      create: {
        slug: trackInfo.slug,
        title: trackInfo.title,
        summary: trackInfo.summary,
        dailyWork: trackInfo.dailyWork,
        entryRole: trackInfo.entryRole,
        requiredTools: trackInfo.requiredTools,
        salaryRange: trackInfo.salaryRange,
        isPublished: true,
        departmentId: computerDept.id,
      },
    });

    // Stable steps
    for (const step of trackInfo.steps) {
      await prisma.trackStep.upsert({
        where: {
          trackId_stepKey: {
            trackId: track.id,
            stepKey: step.stepKey,
          },
        },
        update: {
          orderIndex: step.orderIndex,
          title: step.title,
          description: step.description,
          estimatedHours: step.estimatedHours,
          resourceTitle: step.resourceTitle,
          resourceUrl: step.resourceUrl,
          isPublished: true,
        },
        create: {
          trackId: track.id,
          stepKey: step.stepKey,
          orderIndex: step.orderIndex,
          title: step.title,
          description: step.description,
          estimatedHours: step.estimatedHours,
          resourceTitle: step.resourceTitle,
          resourceUrl: step.resourceUrl,
          isPublished: true,
        },
      });
    }

    // Clean up any test-generated draft revisions (version > 1) and test steps
    await prisma.guideRevision.deleteMany({
      where: {
        trackId: track.id,
        version: { gt: 1 },
      },
    });
    await prisma.trackStep.deleteMany({
      where: {
        trackId: track.id,
        stepKey: { notIn: trackInfo.steps.map((s) => s.stepKey) },
      },
    });

    // Published Guide Revision (Version 1)
    const existingRev = await prisma.guideRevision.findFirst({
      where: {
        trackId: track.id,
        version: 1,
      },
    });

    let revisionId = existingRev?.id;
    if (!existingRev) {
      const newRev = await prisma.guideRevision.create({
        data: {
          trackId: track.id,
          version: 1,
          status: RevisionStatus.PUBLISHED,
          title: trackInfo.title,
          summary: trackInfo.summary,
          taskTitle: trackInfo.taskTitle,
          taskDescription: trackInfo.taskDescription,
          taskVerificationCriteria: trackInfo.taskVerificationCriteria,
          portfolioOutcome: trackInfo.portfolioOutcome,
          authorId: mentor.id,
          reviewerId: deptAdmin.id,
          reviewNotes: 'প্রাথমিক শিক্ষানবিসদের জন্য যাচাইকৃত ও অনুমোদিত গাইডলাইন।',
          publishedAt: new Date(),
          revisionSteps: {
            create: trackInfo.steps.map((s) => ({
              stepKey: s.stepKey,
              orderIndex: s.orderIndex,
              title: s.title,
              description: s.description,
              resourceTitle: s.resourceTitle,
              resourceUrl: s.resourceUrl,
            })),
          },
        },
      });
      revisionId = newRev.id;
    } else {
      await prisma.guideRevision.update({
        where: { id: existingRev.id },
        data: {
          status: RevisionStatus.PUBLISHED,
          title: trackInfo.title,
          summary: trackInfo.summary,
          taskTitle: trackInfo.taskTitle,
          taskDescription: trackInfo.taskDescription,
          taskVerificationCriteria: trackInfo.taskVerificationCriteria,
          portfolioOutcome: trackInfo.portfolioOutcome,
          authorId: mentor.id,
          reviewerId: deptAdmin.id,
          reviewNotes: 'প্রাথমিক শিক্ষানবিসদের জন্য যাচাইকৃত ও অনুমোদিত গাইডলাইন।',
        },
      });
    }

    if (revisionId) {
      await prisma.track.update({
        where: { id: track.id },
        data: {
          publishedRevisionId: revisionId,
          title: trackInfo.title,
          summary: trackInfo.summary,
        },
      });
    }

    console.log(`✓ Track ready: ${track.title}`);
  }

  // 5. Seed a Sample Question and Mentor Answer for verification
  const webTrack = await prisma.track.findUnique({
    where: { slug: 'web-development' },
  });

  if (webTrack) {
    const existingQ = await prisma.question.findFirst({
      where: {
        studentId: student.id,
        trackId: webTrack.id,
      },
    });

    if (!existingQ) {
      const createdQ = await prisma.question.create({
        data: {
          departmentId: computerDept.id,
          trackId: webTrack.id,
          studentId: student.id,
          title: 'এইচটিএমএল ও সিএসএস শেষ করে কি সরাসরি রিয়্যাক্ট শুরু করা ঠিক হবে?',
          body: 'আমি ডিপ্লোমা ৪থ পর্বে পড়ছি। এইচটিএমএল এবং সিএসএস রেসপন্সিভ ডিজাইন শিখেছি। এখন কি সরাসরি রিয়্যাক্ট জেএস শুরু করব নাকি আগে ভ্যানিলা জাভাস্ক্রিপ্ট ভালোভাবে শিখব?',
          projectUrl: 'https://github.com/rakibul-student/portfolio-sample',
          status: QuestionStatus.ANSWERED,
          assignedMentorId: mentor.id,
        },
      });

      await prisma.answer.create({
        data: {
          questionId: createdQ.id,
          authorId: mentor.id,
          body: 'প্রিয় রাকিবুল, কখনোই জাভাস্ক্রিপ্ট স্কিপ করে সরাসরি রিয়্যাক্টে যাওয়া উচিত নয়। রিয়্যাক্ট মূলত জাভাস্ক্রিপ্টের উপর প্রতিষ্ঠিত। আগে অন্তত ES6 সিনট্যাক্স (Arrow functions, Destructuring, Spread operator, Promises, Async/Await, Array methods যেমন map/filter) ভালোভাবে প্র্যাকটিস করুন। এতে রিয়্যাক্ট খুব সহজে বুঝতে পারবেন।',
        },
      });

      console.log('✓ Seeded initial Q&A thread for Computer Web Development');
    }

    // 6. Seed a V4 Verified & Showcased Student Project Submission
    const existingSub = await prisma.projectSubmission.findFirst({
      where: {
        studentId: student.id,
        trackId: webTrack.id,
      },
    });

    if (!existingSub) {
      const sub = await prisma.projectSubmission.create({
        data: {
          studentId: student.id,
          departmentId: computerDept.id,
          trackId: webTrack.id,
          title: 'ডিপ্লোমা শিক্ষার্থীর রেসপন্সিভ পোর্টফোলিও ও প্রজেক্ট শোকেস সাইট',
          status: 'APPROVED',
          currentVersion: 1,
          isPublicShowcase: true,
        },
      });

      const ver = await prisma.submissionVersion.create({
        data: {
          submissionId: sub.id,
          version: 1,
          projectUrl: 'https://github.com/rakibul-student/diploma-portfolio-v1',
          demoUrl: 'https://rakibul-diploma-portfolio.vercel.app',
          notes:
            'HTML5, Tailwind CSS এবং JavaScript ব্যবহার করে ৩৬০ পিক্সেল মোবাইল ও ডেস্কটপ রেসপন্সিভ পোর্টফোলিও তৈরি করেছি। এতে আমার ৩টি ল্যাব প্রজেক্ট ও শিক্ষাগত তথ্য যুক্ত আছে।',
        },
      });

      await prisma.submissionFeedback.create({
        data: {
          submissionId: sub.id,
          versionId: ver.id,
          reviewerId: mentor.id,
          decision: 'APPROVED',
          body: 'চমৎকার কাজ! মোবাইল ও ডেস্কটপ উভয় ভিউতেই লেআউট অত্যন্ত পরিষ্কার এবং সিমান্টিক ট্যাগগুলোর সঠিক ব্যবহার করা হয়েছে। এটি ইন্ডাস্ট্রিয়াল অ্যাটাচমেন্ট ও এন্ট্রি রোলের সিভিতে যুক্ত করার জন্য সম্পূর্ণ প্রস্তুত।',
        },
      });

      console.log('✓ Seeded V4 verified public showcase project for student');
    }
  }

  console.log('--- Idempotent Seed Completed Successfully ---');
}

seed()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
