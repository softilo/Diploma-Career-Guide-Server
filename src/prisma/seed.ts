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

  // 7. Seed Additional Polytechnic Departments (Electrical, Civil, Mechanical, Electronics)
  const additionalDepartments = [
    {
      slug: 'electrical',
      code: 'ET',
      name: 'ইলেকট্রিক্যাল টেকনোলজি (Electrical Technology)',
      description:
        'ইন্ডাস্ট্রিয়াল অটোমেশন, পিএলসি, সাবস্টেশন, পাওয়ার ডিস্ট্রিবিউশন ও ইলেকট্রিক্যাল ডিজাইন পেশার পূর্ণাঙ্গ বাংলা গাইডলাইন।',
      tracks: [
        {
          slug: 'industrial-automation-plc',
          title: 'ইন্ডাস্ট্রিয়াল অটোমেশন ও PLC (Industrial Automation)',
          summary:
            'গার্মেন্টস, ম্যানুফ্যাকচারিং ও ফ্যাক্টরিতে PLC, VFD, সেন্সর এবং মোটর কন্ট্রোল প্যানেল প্রোগ্রামিং ও মেইনটেন্যান্স।',
          dailyWork:
            'PLC ল্যাডার ডায়াগ্রাম ডিজাইন, VFD প্যারামিটার সেটিং, কন্ট্রোল প্যানেল ট্রাবলশুটিং ও সেন্সর ক্যালিব্রেশন।',
          entryRole: 'জুনিয়র অটোমেশন ইঞ্জিনিয়ার / PLC টেকনিশিয়ান',
          requiredTools: 'Siemens TIA Portal, Delta WPLSoft, AutoCAD Electrical, Multimeter, VFD',
          salaryRange: '১৮,০০০ - ৩২,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'Star-Delta মোটর স্টার্টার ও অটোমেটিক ওয়াটার লেভেল কন্ট্রোল ল্যাডার ডায়াগ্রাম তৈরি করুন',
          taskDescription:
            'ম্যাগনেটিক কন্টাক্টর ও টাইমার ব্যবহার করে একটি ৩-ফেজ ইন্ডাকশন মোটরের Star-Delta কন্ট্রোল সার্কিট এবং PLC সিমুলেটরে ল্যাডার লজিক ডিজাইন করুন।',
          taskVerificationCriteria:
            '১. ওভারলোড রিলে ও ইন্টারলকিং সেফটি সঠিকভাবে যুক্ত থাকতে হবে।\n২. টাইমার অনুযায়ী Star থেকে Delta-তে স্বয়ংক্রিয় পরিবর্তন সিমুলেশনে কাজ করতে হবে।\n৩. পূর্ণাঙ্গ ওয়্যারিং ডায়াগ্রাম PDF আকারে ডকুমেন্ট করতে হবে।',
          portfolioOutcome:
            'একটি যাচাইকৃত PLC ল্যাডার প্রোগ্রাম ফাইল ও ইন্ডাস্ট্রিয়াল মোটর কন্ট্রোল সার্কিট ডায়াগ্রাম।',
          steps: [
            {
              stepKey: 'relay-contactor-control',
              orderIndex: 1,
              title: 'ইন্ডাস্ট্রিয়াল রিলে, কন্টাক্টর ও মোটর কন্ট্রোল সার্কিট',
              description:
                'NO/NC কন্টাক্ট, ম্যাগনেটিক কন্টাক্টর, টাইমার, ওভারলোড রিলে ও DOL/Star-Delta স্টার্টার ওয়্যারিং শিখুন।',
              estimatedHours: 14,
              resourceTitle: 'RealPars Industrial Motor Control Basics',
              resourceUrl: 'https://www.realpars.com/',
            },
            {
              stepKey: 'plc-ladder-logic',
              orderIndex: 2,
              title: 'PLC আর্কিটেকচার ও ল্যাডার লজিক প্রোগ্রামিং',
              description:
                'ডিজিটাল ইনপুট/আউটপুট, ল্যাচিং, টাইমার, কাউন্টার ও সেন্সর ইন্টারফেসিং সিমুলেশনে অনুশীলন করুন।',
              estimatedHours: 18,
              resourceTitle: 'PLC Academy Free Ladder Logic Guide',
              resourceUrl: 'https://www.plcacademy.com/plc-programming/',
            },
            {
              stepKey: 'vfd-hmi-integration',
              orderIndex: 3,
              title: 'VFD মোটর স্পিড কন্ট্রোল ও প্যানেল ট্রাবলশুটিং',
              description:
                'ইনভার্টার/VFD দিয়ে মোটরের আরপিএম নিয়ন্ত্রণ, প্যারামিটার সেটআপ ও ফল্ট কোড ডায়াগনসিস শিখুন।',
              estimatedHours: 12,
              resourceTitle: 'VFDs.com Variable Frequency Drive Guide',
              resourceUrl: 'https://www.vfds.com/blog/what-is-a-vfd',
            },
          ],
        },
        {
          slug: 'power-system-substation',
          title: 'সাবস্টেশন ও বিল্ডিং ইলেকট্রিক্যাল ডিজাইন (Power & Substation)',
          summary:
            'বাণিজ্যিক ভবন ও শিল্পকারখানার সাবস্টেশন, ট্রান্সফরমার, সুইচগিয়ার এবং AutoCAD ইলেকট্রিক্যাল লোড প্ল্যানিং।',
          dailyWork:
            'সিঙ্গেল লাইন ডায়াগ্রাম (SLD) ড্রয়িং, ক্যাবল সাইজিং, সাবস্টেশন লগ পর্যবেক্ষণ, PFI প্ল্যান্ট ও আর্থিং পরিদর্শন।',
          entryRole: 'সাবস্টেশন ইঞ্জিনিয়ার / জুনিয়র ইলেকট্রিক্যাল ডিজাইন ইঞ্জিনিয়ার',
          requiredTools: 'AutoCAD Electrical, Earth Tester, Megger, Clamp Meter, BNBC Code',
          salaryRange: '১৬,০০০ - ২৮,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'একটি ৫ তলা ভবনের ইলেকট্রিক্যাল লোড ক্যালকুলেশন ও সিঙ্গেল লাইন ডায়াগ্রাম (SLD) তৈরি করুন',
          taskDescription:
            'BNBC গাইডলাইন অনুসরণ করে একটি ভবনের লাইট, ফ্যান, এসি ও পাম্পের মোট লোড হিসাব করুন এবং AutoCAD-এ মেইন ডিস্ট্রিবিউশন বোর্ড (MDB/SDB) সহ SLD ড্রয়িং তৈরি করুন।',
          taskVerificationCriteria:
            '১. প্রতিটি ফ্লোরের সঠিক ওয়াট/কিলোওয়াট ও সার্কিট ব্রেকার (MCB/MCCB) রেটিং উল্লেখ থাকতে হবে।\n২. সঠিক ক্যাবল সাইজ ও আর্থিং পয়েন্ট দেখাতে হবে।\n৩. AutoCAD (.dwg) ও PDF ফাইল প্রস্তুত থাকতে হবে।',
          portfolioOutcome:
            'কমপ্লিট ইলেকট্রিক্যাল লোড শিডিউল ও AutoCAD সিঙ্গেল লাইন ডায়াগ্রাম (SLD) শিট।',
          steps: [
            {
              stepKey: 'bnbc-load-calculation',
              orderIndex: 1,
              title: 'BNBC স্ট্যান্ডার্ড লোড ক্যালকুলেশন ও ক্যাবল সাইজিং',
              description:
                'কারেন্ট রেটিং, ভোল্টেজ ড্রপ, পাওয়ার ফ্যাক্টর এবং MCB/MCCB নির্বাচন পদ্ধতি শিখুন।',
              estimatedHours: 12,
              resourceTitle: 'Electrical4U Power Distribution & Cable Sizing',
              resourceUrl: 'https://www.electrical4u.com/',
            },
            {
              stepKey: 'autocad-electrical-sld',
              orderIndex: 2,
              title: 'AutoCAD ইলেকট্রিক্যাল লেআউট ও সিঙ্গেল লাইন ডায়াগ্রাম (SLD)',
              description:
                'কন্ডুইট লেআউট, সুইচবোর্ড পজিশন, SDB/MDB ও সাবস্টেশন SLD অঙ্কন শিখুন।',
              estimatedHours: 16,
              resourceTitle: 'Autodesk AutoCAD Electrical Documentation',
              resourceUrl: 'https://help.autodesk.com/view/ACAD_E/2024/ENU/',
            },
            {
              stepKey: 'substation-pfi-safety',
              orderIndex: 3,
              title: '১১/০.৪ কেভি সাবস্টেশন সরঞ্জাম ও PFI মেইনটেন্যান্স',
              description:
                'HT/LT প্যানেল, ভ্যাকুয়াম সার্কিট ব্রেকার (VCB), ট্রান্সফরমার অয়েল টেস্ট ও PFI ক্যাপাসিটর ব্যাংক রক্ষণাবেক্ষণ।',
              estimatedHours: 14,
              resourceTitle: 'EEP Electrical Engineering Portal - Substations',
              resourceUrl: 'https://electrical-engineering-portal.com/',
            },
          ],
        },
      ],
    },
    {
      slug: 'civil',
      code: 'CT',
      name: 'সিভিল টেকনোলজি (Civil Technology)',
      description:
        'কনস্ট্রাকশন সাইট সুপারভিশন, বিওকিউ এস্টিমেটিং, অটোক্যাড স্ট্রাকচারাল ড্রাফটিং ও সার্ভেয়িং পেশার বাংলা গাইডলাইন।',
      tracks: [
        {
          slug: 'structural-autocad-estimating',
          title: 'ক্যাড ড্রাফটিং ও প্রজেক্ট এস্টিমেটিং (AutoCAD & BOQ)',
          summary:
            'ভবনের ফ্লোর প্ল্যান, স্ট্রাকচারাল ডিটেইলিং, রড বাইন্ডিং শিডিউল এবং নির্মাণ সামগ্রীর পরিমাণ ও খরচ (BOQ) হিসাব।',
          dailyWork:
            'AutoCAD-এ আর্কিটেকচারাল ও স্ট্রাকচারাল ওয়ার্কিং ড্রয়িং তৈরি এবং Excel-এ রড, সিমেন্ট, বালি ও ইটের এস্টিমেট প্রস্তুত করা।',
          entryRole: 'ক্যাড ইঞ্জিনিয়ার / জুনিয়র এস্টিমেটর',
          requiredTools: 'AutoCAD 2D/3D, MS Excel, Revit Structure, BNBC Detailing Manual',
          salaryRange: '১৬,০০০ - ৩০,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'একটি ২-ইউনিট আবাসিক ভবনের ফ্লোর প্ল্যান ও ফাউন্ডেশন এস্টিমেট (BOQ) তৈরি করুন',
          taskDescription:
            'AutoCAD-এ কলাম লেআউট ও ফ্লোর প্ল্যান এঁকে MS Excel-এ ফুটিং ও শর্ট কলামের কংক্রিট এবং রডের (Bar Bending Schedule) পূর্ণাঙ্গ হিসাব তৈরি করুন।',
          taskVerificationCriteria:
            '১. ড্রয়িংয়ে সঠিক ডাইমেনশন, গ্রিড লাইন ও কলাম শিডিউল থাকতে হবে।\n২. Excel শিটে রডের ডায়া অনুযায়ী ওজন (কেজি/টন) এবং সিমেন্ট-বালি-খোয়ার সিএফটি হিসাব নির্ভুল হতে হবে।',
          portfolioOutcome:
            'পূর্ণাঙ্গ AutoCAD ওয়ার্কিং ড্রয়িং শিট এবং Excel BOQ ও বার বেন্ডিং শিডিউল ফাইল।',
          steps: [
            {
              stepKey: 'autocad-civil-drafting',
              orderIndex: 1,
              title: 'AutoCAD ফ্লোর প্ল্যান, সেকশন ও এলিভেশন ড্রাফটিং',
              description:
                'লেয়ার ম্যানেজমেন্ট, কলাম গ্রিড, বিম-স্ল্যাব সেকশন এবং রাজউক/পৌরসভা স্ট্যান্ডার্ড শিট লেআউট শিখুন।',
              estimatedHours: 16,
              resourceTitle: 'Autodesk Civil & Architectural Drafting Guide',
              resourceUrl: 'https://www.autodesk.com/learn',
            },
            {
              stepKey: 'boq-bar-bending',
              orderIndex: 2,
              title: 'নির্মাণ এস্টিমেটিং, BOQ ও বার বেন্ডিং শিডিউল (BBS)',
              description:
                'মাটি কাটা, আরসিসি ঢালাই, গাঁথুনি, প্লাস্টার ও রডের ল্যাপিং/হুকসহ ওজন বের করার এক্সেল ফর্মুলা শিখুন।',
              estimatedHours: 15,
              resourceTitle: 'The Constructor - Quantity Surveying & BOQ',
              resourceUrl: 'https://theconstructor.org/practical-guide/',
            },
          ],
        },
        {
          slug: 'construction-site-supervision',
          title: 'কনস্ট্রাকশন সাইট ইঞ্জিনিয়ারিং ও QC (Site Supervision)',
          summary:
            'নির্মাণ সাইটে ড্রয়িং অনুযায়ী লেআউট দেওয়া, শাটারিং ও রড বাঁধাই চেক করা, কংক্রিট ঢালাই এবং কাজের মান নিয়ন্ত্রণ।',
          dailyWork:
            'সাইটে মিস্ত্রি ও ঠিকাদারের কাজ তদারকি, লেভেল মেশিন দিয়ে লেভেল চেক, স্লাম্প টেস্ট ও ডেইলি প্রগ্রেস রিপোর্ট তৈরি।',
          entryRole: 'সাইট ইঞ্জিনিয়ার / প্রজেক্ট সুপারভাইজার',
          requiredTools: 'Auto Level, Total Station, Measuring Tape, Plumb Bob, MS Excel',
          salaryRange: '১৬,০০০ - ২৮,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'কলাম-বিম ঢালাইয়ের প্রি-কনক্রিটিং চেকলিস্ট ও ৭ দিনের সাইট প্রগ্রেস রিপোর্ট তৈরি করুন',
          taskDescription:
            'একটি আরসিসি ছাদ বা বিম ঢালাইয়ের আগে শাটারিং, ক্লিয়ার কভার, রডের স্পেসিং ও ল্যাপিং যাচাইয়ের একটি বাস্তব সাইট ইন্সপেকশন রিপোর্ট তৈরি করুন।',
          taskVerificationCriteria:
            '১. কলাম ও বিমের ল্যাপিং জোন এবং ক্লিয়ার কভার ব্লকের সঠিক মাপ উল্লেখ থাকতে হবে।\n২. কংক্রিট মিক্স রেশিও ও কিউরিং শিডিউল যুক্ত থাকতে হবে।',
          portfolioOutcome:
            'স্ট্যান্ডার্ড সাইট কোয়ালিটি কন্ট্রোল (QC) ইন্সপেকশন চেকলিস্ট ও ডেইলি সাইট লগবুক টেমপ্লেট।',
          steps: [
            {
              stepKey: 'drawing-reading-layout',
              orderIndex: 1,
              title: 'স্ট্রাকচারাল ড্রয়িং রিডিং ও সাইট লেআউট পদ্ধতি',
              description:
                'গ্রিড রেফারেন্স ধরে সুতা ও চুন দিয়ে ফাউন্ডেশন লেআউট এবং অটো লেভেল দিয়ে বেঞ্চমার্ক স্থাপন শিখুন।',
              estimatedHours: 12,
              resourceTitle: 'Civil Digital - Site Engineering & Layout',
              resourceUrl: 'https://civildigital.com/',
            },
            {
              stepKey: 'rcc-shuttering-qc',
              orderIndex: 2,
              title: 'শাটারিং, রড বাইন্ডিং ও কংক্রিট কোয়ালিটি কন্ট্রোল',
              description:
                'ক্লিয়ার কভার, স্টিরাপ হুক (১৩৫ ডিগ্রি), স্লাম্প টেস্ট, সিলিন্ডার টেস্ট ও কিউরিং তদারকি শিখুন।',
              estimatedHours: 14,
              resourceTitle: 'The Constructor - Site Inspection Checklists',
              resourceUrl: 'https://theconstructor.org/construction/',
            },
          ],
        },
      ],
    },
    {
      slug: 'mechanical',
      code: 'MT',
      name: 'মেকানিক্যাল টেকনোলজি (Mechanical Technology)',
      description:
        'ক্যাড-ক্যাম মেশিন ডিজাইন, ইন্ডাস্ট্রিয়াল মেইনটেন্যান্স, এইচভিএসি (HVAC) এবং প্রোডাকশন ইঞ্জিনিয়ারিং পেশার গাইডলাইন।',
      tracks: [
        {
          slug: 'cad-cam-solidworks',
          title: '৩ডি মেশিন ডিজাইন ও CAD/CAM (SolidWorks & Design)',
          summary:
            'মেশিনের পার্টস, মোল্ড, শিট মেটাল ও মেকানিক্যাল অ্যাসেম্বলি ৩ডি মডেলিং এবং সিএনসি ম্যানুফ্যাকচারিং ড্রয়িং তৈরি।',
          dailyWork:
            'SolidWorks ও AutoCAD-এ ৩ডি পার্ট মডেলিং, টলারেন্সসহ ২ডি ম্যানুফ্যাকচারিং শিট এবং অ্যাসেম্বলি মোশন যাচাই।',
          entryRole: 'জুনিয়র মেকানিক্যাল ডিজাইন ইঞ্জিনিয়ার / CAD-CAM অপারেটর',
          requiredTools: 'SolidWorks, AutoCAD Mechanical, Vernier Caliper, Micrometer',
          salaryRange: '১৮,০০০ - ৩২,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'একটি ইন্ডাস্ট্রিয়াল গিয়ারবক্স বা স্ক্রু-জ্যাকের ৩ডি পার্টস ও অ্যাসেম্বলি ড্রয়িং তৈরি করুন',
          taskDescription:
            'SolidWorks বা AutoCAD-এ অন্তত ৪টি পার্টস সংবলিত একটি মেকানিক্যাল অ্যাসেম্বলি তৈরি করুন এবং সেকশন ভিউ ও Bill of Materials (BOM) সহ ২ডি ড্রয়িং শিট বের করুন।',
          taskVerificationCriteria:
            '১. সকল পার্টসের সঠিক ডাইমেনশন ও টলারেন্স উল্লেখ থাকতে হবে।\n২. অ্যাসেম্বলিতে কোনো পার্ট ইন্টারফেয়ারেন্স থাকা যাবে না।\n৩. এক্সপ্লোডেড ভিউ ও BOM টেবিল PDF শিটে যুক্ত থাকতে হবে।',
          portfolioOutcome:
            '৩ডি মেকানিক্যাল অ্যাসেম্বলি রেন্ডার ও ম্যানুফ্যাকচারিং ড্রয়িং পোর্টফোলিও শিট।',
          steps: [
            {
              stepKey: 'engineering-drawing-gdt',
              orderIndex: 1,
              title: 'মেকানিক্যাল ড্রয়িং রিডিং, ফিট ও টলারেন্স (GD&T)',
              description:
                'অর্থোগ্রাফিক প্রজেকশন, সেকশনাল ভিউ, সারফেস ফিনিশ ও ক্যালিপার/মাইক্রোমিটার পরিমাপ শিখুন।',
              estimatedHours: 12,
              resourceTitle: 'MIT OpenCourseWare - Design & Manufacturing',
              resourceUrl: 'https://ocw.mit.edu/',
            },
            {
              stepKey: 'solidworks-3d-assembly',
              orderIndex: 2,
              title: 'SolidWorks ৩ডি পার্ট মডেলিং ও অ্যাসেম্বলি ডিজাইন',
              description:
                'স্কেচ কনস্ট্রেইন্ট, এক্সট্রুড, রিভলভ, মেটস এবং ২ডি প্রোডাকশন ড্রয়িং শিট জেনারেশন শিখুন।',
              estimatedHours: 18,
              resourceTitle: 'SolidWorks Official Tutorials & MySolidWorks',
              resourceUrl: 'https://my.solidworks.com/',
            },
          ],
        },
        {
          slug: 'hvac-industrial-maintenance',
          title: 'ইন্ডাস্ট্রিয়াল মেইনটেন্যান্স ও HVAC সিস্টেম',
          summary:
            'ফ্যাক্টরি বয়লার, কম্প্রেসর, পাম্প, হাইড্রোলিক/নিউম্যাটিক সিস্টেম এবং সেন্ট্রাল এয়ার কন্ডিশনিং (HVAC) রক্ষণাবেক্ষণ।',
          dailyWork:
            'প্রিভেন্টিভ মেইনটেন্যান্স চেকলিস্ট বাস্তবায়ন, বিয়ারিং-সিল পরিবর্তন, চিলার/বয়লার প্রেসার মনিটরিং ও ব্রেকডাউন মেরামত।',
          entryRole: 'অ্যাসিস্ট্যান্ট মেইনটেন্যান্স ইঞ্জিনিয়ার / HVAC ইঞ্জিনিয়ার',
          requiredTools: 'Pressure Gauge, Tachometer, Alignment Tool, Pneumatic/Hydraulic Kit',
          salaryRange: '১৭,০০০ - ৩০,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'একটি সেন্ট্রিফিউগাল পাম্প ও এয়ার কম্প্রেসরের মাসিক প্রিভেন্টিভ মেইনটেন্যান্স শিডিউল তৈরি করুন',
          taskDescription:
            'ফ্যাক্টরির ইউটিলিটি সেকশনের পাম্প ও কম্প্রেসরের লুব্রিকেশন, ভাইব্রেশন, অ্যালাইনমেন্ট এবং সেফটি ভালভ যাচাইয়ের একটি পূর্ণাঙ্গ মেইনটেন্যান্স প্ল্যান ও ফল্ট ডায়াগনসিস চার্ট তৈরি করুন।',
          taskVerificationCriteria:
            '১. দৈনিক, সাপ্তাহিক ও মাসিক চেকপয়েন্টগুলো আলাদাভাবে তালিকাবদ্ধ থাকতে হবে।\n২. কমন ৩টি যান্ত্রিক ত্রুটি ও তার তাৎক্ষণিক সমাধান উল্লেখ থাকতে হবে।',
          portfolioOutcome:
            'ইন্ডাস্ট্রিয়াল ইউটিলিটি প্রিভেন্টিভ মেইনটেন্যান্স (PM) শিট ও ট্রাবলশুটিং গাইড।',
          steps: [
            {
              stepKey: 'pumps-compressors-boilers',
              orderIndex: 1,
              title: 'পাম্প, কম্প্রেসর, বয়লার ও ইউটিলিটি মেশিনারি',
              description:
                'ক্যাভিটেশন রোধ, শ্যাফট অ্যালাইনমেন্ট, বিয়ারিং লুব্রিকেশন ও বয়লার সেফটি মাউন্টিংস পরিচালনা শিখুন।',
              estimatedHours: 14,
              resourceTitle: 'Engineering ToolBox - Mechanical Systems',
              resourceUrl: 'https://www.engineeringtoolbox.com/',
            },
            {
              stepKey: 'hvac-chiller-ducting',
              orderIndex: 2,
              title: 'সেন্ট্রাল HVAC, চিলার ও ডাক্টিং মেইনটেন্যান্স',
              description:
                'রেফ্রিজারেশন সাইকেল, AHU, FCU, কুলিং টাওয়ার ও হিট লোড ক্যালকুলেশনের মূলনীতি আয়ত্ত করুন।',
              estimatedHours: 14,
              resourceTitle: 'The Engineering Mindset - HVAC & Chiller Basics',
              resourceUrl: 'https://theengineeringmindset.com/',
            },
          ],
        },
      ],
    },
    {
      slug: 'electronics',
      code: 'ENT',
      name: 'ইলেকট্রনিক্স টেকনোলজি (Electronics Technology)',
      description:
        'এমবেডেড সিস্টেম, আইওটি (IoT), মাইক্রোকন্ট্রোলার প্রোগ্রামিং এবং পিসিবি ডিজাইন ও ইন্ডাস্ট্রিয়াল ইলেকট্রনিক্স মেরামত গাইডলাইন।',
      tracks: [
        {
          slug: 'embedded-systems-iot',
          title: 'এমবেডেড সিস্টেম ও IoT ডেভেলপমেন্ট (Embedded & IoT)',
          summary:
            'মাইক্রোকন্ট্রোলার (Arduino, ESP32, STM32), সেন্সর, অ্যাকচুয়েটর ও সি/সি++ প্রোগ্রামিং দিয়ে স্মার্ট ডিভাইস তৈরি।',
          dailyWork:
            'ফার্মওয়্যার কোডিং, সেন্সর ডাটা রিডিং, সিরিয়াল কমিউনিকেশন (I2C/SPI/UART) ও প্রোটোটাইপ সার্কিট টেস্টিং।',
          entryRole: 'জুনিয়র এমবেডেড সিস্টেম ইঞ্জিনিয়ার / R&D টেকনিশিয়ান',
          requiredTools: 'Arduino IDE, ESP32, Proteus, Oscilloscope, Logic Analyzer, C/C++',
          salaryRange: '১৮,০০০ - ৩৪,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'ESP32 দিয়ে তাপমাত্রা ও গ্যাস লিকেজ অ্যালার্ট সিস্টেম তৈরি ও সিমুলেশন করুন',
          taskDescription:
            'সেন্সর থেকে রিয়েল-টাইম ডাটা পড়ে ডিসপ্লেতে দেখানো এবং বিপদসীমা অতিক্রম করলে বাজার ও ওয়েব ড্যাশবোর্ডে সংকেত পাঠানোর একটি ওয়ার্কিং প্রোটোটাইপ বা Proteus সিমুলেশন তৈরি করুন।',
          taskVerificationCriteria:
            '১. সেন্সর ক্যালিব্রেশন ও থ্রেশহোল্ড লজিক সঠিকভাবে কাজ করতে হবে।\n২. সার্কিট স্কিম্যাটিক ডায়াগ্রাম ও ক্লিন C/C++ সোর্স কোড গিটহাবে থাকতে হবে।',
          portfolioOutcome:
            'একটি ওয়ার্কিং IoT প্রোটোটাইপ/সিমুলেশন ভিডিও, সার্কিট স্কিম্যাটিক ও ফার্মওয়্যার রিপোজিটরি।',
          steps: [
            {
              stepKey: 'embedded-c-microcontroller',
              orderIndex: 1,
              title: 'Embedded C ও মাইক্রোকন্ট্রোলার ইন্টারফেসিং',
              description:
                'GPIO, ADC, PWM, টাইমার ইন্টারাপ্ট এবং এলসিডি/সেন্সর ইন্টারফেসিং হাতে-কলমে শিখুন।',
              estimatedHours: 16,
              resourceTitle: 'Random Nerd Tutorials - ESP32 & Arduino Projects',
              resourceUrl: 'https://randomnerdtutorials.com/',
            },
            {
              stepKey: 'iot-protocols-dashboard',
              orderIndex: 2,
              title: 'IoT প্রোটোকল (MQTT/HTTP) ও ক্লাউড ড্যাশবোর্ড',
              description:
                'ESP32 ওয়াইফাই মডিউল দিয়ে সার্ভারে ডাটা পাঠানো এবং রিমোট রিলে কন্ট্রোল প্র্যাকটিস করুন।',
              estimatedHours: 14,
              resourceTitle: 'Espressif ESP-IDF & IoT Documentation',
              resourceUrl: 'https://docs.espressif.com/',
            },
          ],
        },
        {
          slug: 'pcb-design-hardware',
          title: 'পিসিবি ডিজাইন ও ইন্ডাস্ট্রিয়াল সার্কিট রিপেয়ারিং (PCB & Hardware)',
          summary:
            'KiCad/EasyEDA দিয়ে প্রফেশনাল পিসিবি বোর্ড ডিজাইন, এসএমডি সোল্ডারিং এবং পাওয়ার সাপ্লাই/ইনভার্টার সার্কিট ট্রাবলশুটিং।',
          dailyWork:
            'স্কিম্যাটিক ক্যাপচার, মাল্টি-লেয়ার পিসিবি রাউটিং, Gerber ফাইল তৈরি এবং অসিলোস্কোপ/মাল্টিমিটার দিয়ে বোর্ড টেস্ট।',
          entryRole: 'পিসিবি ডিজাইন ইঞ্জিনিয়ার / হার্ডওয়্যার সার্ভিস ইঞ্জিনিয়ার',
          requiredTools: 'KiCad, EasyEDA, Soldering Station, Digital Oscilloscope, Multimeter',
          salaryRange: '১৬,০০০ - ৩০,০০০ ৳ / মাস (এন্ট্রি লেভেল)',
          taskTitle: 'একটি ১২ ভোল্ট ডুয়াল রেগুলেটেড পাওয়ার সাপ্লাইয়ের স্কিম্যাটিক ও পিসিবি লেআউট তৈরি করুন',
          taskDescription:
            'KiCad বা EasyEDA ব্যবহার করে ট্রান্সফরমার, ব্রিজ রেকটিফায়ার, ফিল্টার ক্যাপাসিটর ও ভোল্টেজ রেগুলেটর আইসি দিয়ে একটি সিঙ্গেল-লেয়ার পিসিবি বোর্ড ডিজাইন করুন।',
          taskVerificationCriteria:
            '১. Design Rule Check (DRC)-এ কোনো এরর বা শর্ট সার্কিট থাকা যাবে না।\n২. পাওয়ার ট্র্যাকের প্রস্থ কারেন্ট অনুযায়ী সঠিক হতে হবে এবং ৩ডি ভিউ ও Gerber ফাইল প্রস্তুত থাকতে হবে।',
          portfolioOutcome:
            'উৎপাদন-উপযোগী Gerber ফাইল, ৩ডি পিসিবি রেন্ডার ও Bill of Materials (BOM)।',
          steps: [
            {
              stepKey: 'analog-power-electronics',
              orderIndex: 1,
              title: 'পাওয়ার ইলেকট্রনিক্স, MOSFET, IGBT ও SMPS বিশ্লেষণ',
              description:
                'রেকটিফায়ার, বাক/বুস্ট কনভার্টার, অপ-অ্যাম্প ও সুইচিং পাওয়ার সাপ্লাই সার্কিট ডায়াগনসিস শিখুন।',
              estimatedHours: 14,
              resourceTitle: 'All About Circuits - Power & Analog Electronics',
              resourceUrl: 'https://www.allaboutcircuits.com/textbook/',
            },
            {
              stepKey: 'kicad-pcb-layout',
              orderIndex: 2,
              title: 'KiCad স্কিম্যাটিক ডিজাইন, ফুটপ্রিন্ট ও পিসিবি রাউটিং',
              description:
                'কম্পোনেন্ট প্লেসমেন্ট, কপার পোর (Ground Plane), DRC চেক ও Gerber এক্সপোর্ট শিখুন।',
              estimatedHours: 16,
              resourceTitle: 'KiCad Official Getting Started Guide',
              resourceUrl: 'https://docs.kicad.org/',
            },
          ],
        },
      ],
    },
  ];

  for (const deptData of additionalDepartments) {
    const dept = await prisma.department.upsert({
      where: { slug: deptData.slug },
      update: {
        name: deptData.name,
        code: deptData.code,
        description: deptData.description,
        isPublished: true,
        launchedAt: new Date(),
      },
      create: {
        slug: deptData.slug,
        code: deptData.code,
        name: deptData.name,
        description: deptData.description,
        isPublished: true,
        launchedAt: new Date(),
      },
    });

    await prisma.membership.upsert({
      where: {
        userId_departmentId_role: {
          userId: deptAdmin.id,
          departmentId: dept.id,
          role: DepartmentRole.DEPARTMENT_ADMIN,
        },
      },
      update: {},
      create: {
        userId: deptAdmin.id,
        departmentId: dept.id,
        role: DepartmentRole.DEPARTMENT_ADMIN,
        expertise: `${deptData.code} Curriculum & Editorial Review`,
      },
    });

    await prisma.membership.upsert({
      where: {
        userId_departmentId_role: {
          userId: mentor.id,
          departmentId: dept.id,
          role: DepartmentRole.MENTOR,
        },
      },
      update: {},
      create: {
        userId: mentor.id,
        departmentId: dept.id,
        role: DepartmentRole.MENTOR,
        expertise: `${deptData.code} Practical Labs & Industry Guidance`,
      },
    });

    for (const tInfo of deptData.tracks) {
      const trk = await prisma.track.upsert({
        where: { slug: tInfo.slug },
        update: {
          title: tInfo.title,
          summary: tInfo.summary,
          dailyWork: tInfo.dailyWork,
          entryRole: tInfo.entryRole,
          requiredTools: tInfo.requiredTools,
          salaryRange: tInfo.salaryRange,
          isPublished: true,
          departmentId: dept.id,
        },
        create: {
          slug: tInfo.slug,
          title: tInfo.title,
          summary: tInfo.summary,
          dailyWork: tInfo.dailyWork,
          entryRole: tInfo.entryRole,
          requiredTools: tInfo.requiredTools,
          salaryRange: tInfo.salaryRange,
          isPublished: true,
          departmentId: dept.id,
        },
      });

      for (const st of tInfo.steps) {
        await prisma.trackStep.upsert({
          where: {
            trackId_stepKey: {
              trackId: trk.id,
              stepKey: st.stepKey,
            },
          },
          update: {
            orderIndex: st.orderIndex,
            title: st.title,
            description: st.description,
            estimatedHours: st.estimatedHours,
            resourceTitle: st.resourceTitle,
            resourceUrl: st.resourceUrl,
            isPublished: true,
          },
          create: {
            trackId: trk.id,
            stepKey: st.stepKey,
            orderIndex: st.orderIndex,
            title: st.title,
            description: st.description,
            estimatedHours: st.estimatedHours,
            resourceTitle: st.resourceTitle,
            resourceUrl: st.resourceUrl,
            isPublished: true,
          },
        });
      }

      const existingRev = await prisma.guideRevision.findFirst({
        where: { trackId: trk.id, version: 1 },
      });

      let revId = existingRev?.id;
      if (!existingRev) {
        const createdRev = await prisma.guideRevision.create({
          data: {
            trackId: trk.id,
            version: 1,
            status: RevisionStatus.PUBLISHED,
            title: tInfo.title,
            summary: tInfo.summary,
            taskTitle: tInfo.taskTitle,
            taskDescription: tInfo.taskDescription,
            taskVerificationCriteria: tInfo.taskVerificationCriteria,
            portfolioOutcome: tInfo.portfolioOutcome,
            authorId: mentor.id,
            reviewerId: deptAdmin.id,
            reviewNotes: 'যাচাইকৃত ও অনুমোদিত ডিপার্টমেন্ট গাইডলাইন।',
            publishedAt: new Date(),
            revisionSteps: {
              create: tInfo.steps.map((s) => ({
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
        revId = createdRev.id;
      }

      if (revId) {
        await prisma.track.update({
          where: { id: trk.id },
          data: { publishedRevisionId: revId },
        });
      }
    }

    console.log(`✓ Department & Tracks ready: ${dept.name}`);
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
