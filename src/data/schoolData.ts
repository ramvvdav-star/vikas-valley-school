export const VVPS_ASSETS = {
  crest: '/src/assets/images/vvps_crest_emblem_1796279749415.jpg',
  campusHero: '/src/assets/images/vvps_campus_hero_1796279750378.jpg',
  smartClassroom: '/src/assets/images/vvps_smart_classroom_1796279750619.jpg',
  scienceLab: '/src/assets/images/vvps_science_lab_1796279751915.jpg',
  libraryHall: '/src/assets/images/vvps_library_hall_1796279751899.jpg',
  sportsCampus: '/src/assets/images/vvps_sports_campus_1796279753248.jpg',
};

export interface FacilityItem {
  slug: string;
  title: string;
  shortTitle: string;
  summary: string;
  description: string;
  highlights: string[];
  image: string;
  imageAlt: string;
  specLabel: string;
}

export interface AcademicWing {
  id: string;
  title: string;
  grades: string;
  subtitle: string;
  summary: string;
  highlights: string[];
  image: string;
  imageAlt: string;
}

export interface StudentLifeCategory {
  id: string;
  title: string;
  kicker: string;
  summary: string;
  activities: string[];
}

export const CORE_VALUES = [
  {
    number: '01',
    title: 'Intellectual Curiosity',
    detail: 'Encouraging learners to ask thoughtful questions, investigate evidence, and connect classroom concepts to real-world phenomena.',
  },
  {
    number: '02',
    title: 'Ethical Integrity',
    detail: 'Cultivating honesty, accountability, mutual respect, and responsible digital and civic citizenship across every grade.',
  },
  {
    number: '03',
    title: 'Holistic Balance',
    detail: 'Harmonizing academic mastery with athletics, visual and performing arts, environmental stewardship, and emotional wellbeing.',
  },
  {
    number: '04',
    title: 'Collaborative Partnership',
    detail: 'Building transparent trust between educators, students, and families through regular dialogue and real-time portal visibility.',
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    slug: 'smart-classrooms',
    title: 'Interactive Smart Classrooms',
    shortTitle: 'Smart Classrooms',
    summary: 'Daylit learning studios equipped with interactive digital boards, visual simulation aids, and ergonomic seating.',
    description:
      'Every classroom at Vikas Valley Public School is designed to support multi-sensory instruction. Teachers pair structured whiteboard explanation with interactive digital visualizers, 3D scientific simulations, and collaborative seating layouts.',
    highlights: [
      'Interactive digital display panels for visual concept reinforcement',
      'Cross-ventilated, naturally illuminated learning spaces',
      'Age-appropriate ergonomic furniture and reading corners',
      'Acoustic clarity supporting seminar discussions and group presentations',
    ],
    image: VVPS_ASSETS.smartClassroom,
    imageAlt: 'Students and teacher in a bright Vikas Valley Public School smart classroom',
    specLabel: 'Digital Learning Studios',
  },
  {
    slug: 'science-laboratories',
    title: 'Science Laboratories',
    shortTitle: 'Science Laboratories',
    summary: 'Dedicated Physics, Chemistry, Biology, and Junior Discovery labs built for hands-on experimental inquiry.',
    description:
      'Guided laboratory practice transforms theoretical principles into lasting scientific understanding. Our laboratories feature calibrated apparatus, optical microscopes, fume-safe ventilation, and structured safety protocols.',
    highlights: [
      'Separate practical workstations for Physics, Chemistry, and Biology',
      'Optical microscopy, titration benches, and sensor-based measurement kits',
      'Supervised lab safety gear, eyewash stations, and fire extinguishers',
      'Dedicated preparation room and digital data-logging readiness',
    ],
    image: VVPS_ASSETS.scienceLab,
    imageAlt: 'Vikas Valley Public School students conducting supervised science experiments',
    specLabel: 'Physics · Chemistry · Biology',
  },
  {
    slug: 'computer-laboratories',
    title: 'Computer & Innovation Laboratories',
    shortTitle: 'Computer Laboratories',
    summary: 'Modern computing and coding labs supporting computational thinking, programming, and digital literacy.',
    description:
      'Students build foundational fluency in logic, algorithmic problem solving, data literacy, and ethical technology use. Structured lab hours ensure one-to-one workstation access during practical sessions.',
    highlights: [
      'Dedicated student workstations with updated productivity and coding tools',
      'Curriculum modules covering Python, web fundamentals, and data analysis',
      'Filtered, supervised academic internet access',
      'Introductory robotics and microcontroller prototyping corner',
    ],
    image: VVPS_ASSETS.smartClassroom,
    imageAlt: 'Modern technology-enabled classroom and computing workspace',
    specLabel: 'Computing & Coding',
  },
  {
    slug: 'library',
    title: 'Central Library & Reading Hall',
    shortTitle: 'Library',
    summary: 'Sunlit oak-lined reading sanctuary housing curated fiction, reference encyclopedias, journals, and study tables.',
    description:
      'Our library fosters quiet independent study and lifelong reading habits. Students across all wings enjoy scheduled weekly library periods alongside open research access managed through our digital library catalog.',
    highlights: [
      'Age-graded literature collections from Early Readers to Senior Reference',
      'Dedicated quiet reading tables and collaborative research zones',
      'Periodicals, science journals, and competitive exam reference shelves',
      'ERP-integrated book issue and return tracking for students and staff',
    ],
    image: VVPS_ASSETS.libraryHall,
    imageAlt: 'Sunlit Vikas Valley Public School library reading hall',
    specLabel: 'Print & Reference Archive',
  },
  {
    slug: 'sports-facilities',
    title: 'Sports & Athletics Complex',
    shortTitle: 'Sports Facilities',
    summary: 'Expansive playing fields, athletics track, indoor games arena, and morning yoga grounds.',
    description:
      'Physical vitality and sportsmanship sit at the heart of campus life. Dedicated coaches mentor students in track athletics, football, basketball, cricket nets, badminton, chess, and structured yoga.',
    highlights: [
      'Multi-lane athletics track and full-size natural turf playing field',
      'Guided morning yoga and physical conditioning programmes',
      'Inter-house tournaments fostering teamwork and resilience',
      'Indoor table tennis, chess, and carrom activity zone',
    ],
    image: VVPS_ASSETS.sportsCampus,
    imageAlt: 'Vikas Valley Public School green athletics track and sports ground',
    specLabel: 'Outdoor & Indoor Sports',
  },
  {
    slug: 'transportation',
    title: 'School Transportation Fleet',
    shortTitle: 'Transportation',
    summary: 'Organized bus routes with trained drivers, lady attendants, first-aid kits, and clear pickup schedules.',
    description:
      'Safe daily commuting gives families peace of mind. Route assignments, stop timings, vehicle identifiers, and driver contacts are centrally coordinated in the School ERP Transport Module.',
    highlights: [
      'Verified drivers and trained female attendants on active bus routes',
      'First-aid kits, fire extinguishers, and speed-governed vehicles',
      'Student transport pass & route linkage inside the ERP Portal',
      'Published pickup and drop timetables confirmed by the Transport Desk',
    ],
    image: VVPS_ASSETS.campusHero,
    imageAlt: 'Vikas Valley Public School campus driveway and arrival courtyard',
    specLabel: 'Supervised Bus Network',
  },
  {
    slug: 'medical-facilities',
    title: 'Medical & Wellness Infirmary',
    shortTitle: 'Medical Facilities',
    summary: 'On-campus health room equipped for first aid, rest beds, periodic health check-ups, and emergency coordination.',
    description:
      'Student wellbeing is monitored proactively. The school infirmary provides immediate first-aid attention, comfortable observation beds, temperature/vision screening camps, and prompt parent notification protocols.',
    highlights: [
      'Dedicated infirmary room with resting beds and essential medical supplies',
      'Annual preventive health, dental, and vision screening records',
      'Immediate parent call protocol for illness or minor campus injuries',
      'Emergency tie-up protocol with nearby multi-specialty hospital',
    ],
    image: VVPS_ASSETS.campusHero,
    imageAlt: 'Calm landscaped campus wing housing student wellness services',
    specLabel: 'First Aid & Health Care',
  },
  {
    slug: 'activity-rooms',
    title: 'Creative Activity & Performing Arts Rooms',
    shortTitle: 'Activity Rooms',
    summary: 'Dedicated studios for visual arts, music, theatre, clay craft, and early-years Montessori exploration.',
    description:
      'Creative expression nurtures imagination and confidence. Our activity wing provides specialized acoustics and workspaces for painting, pottery, vocal and instrumental music, dance, and dramatic arts.',
    highlights: [
      'Visual arts studio for sketching, watercolour, and craft design',
      'Music and performing arts room with classical and contemporary instruments',
      'Montessori & sensory discovery room for Foundational Years',
      'Student exhibition gallery celebrating seasonal creative projects',
    ],
    image: VVPS_ASSETS.libraryHall,
    imageAlt: 'Creative collaborative learning space inside Vikas Valley Public School',
    specLabel: 'Art · Music · Montessori',
  },
  {
    slug: 'campus-infrastructure',
    title: 'Green Campus Infrastructure',
    shortTitle: 'Campus Infrastructure',
    summary: 'Contemporary sandstone-and-glass academic blocks, rainwater harvesting, and shaded landscaped courtyards.',
    description:
      'Thoughtful campus architecture shapes how students feel and learn. Wide corridors, barrier-free ramps, filtered drinking water stations, and abundant greenery create a serene academic atmosphere.',
    highlights: [
      'Spacious ventilated classrooms, wide staircases, and accessible ramps',
      'RO-purified drinking water stations and clean sanitation blocks on every floor',
      'Rainwater harvesting, solar readiness, and landscaped green courtyards',
      'Multipurpose assembly courtyard and seminar hall',
    ],
    image: VVPS_ASSETS.campusHero,
    imageAlt: 'Architectural overview of Vikas Valley Public School campus',
    specLabel: 'Sustainable Architecture',
  },
  {
    slug: 'safety-security',
    title: 'Campus Safety & Security',
    shortTitle: 'Safety & Security',
    summary: '24/7 gated perimeter supervision, CCTV coverage of common corridors, visitor verification, and fire safety drills.',
    description:
      'Every child’s physical and emotional safety is non-negotiable. Entry gates follow strict visitor logging, corridors are monitored via CCTV, and regular evacuation and fire-safety drills keep staff and students prepared.',
    highlights: [
      'Controlled campus entry with visitor identity registration and escort policy',
      'CCTV monitoring across entry gates, corridors, staircases, and grounds',
      'Fire-fighting hydrants, extinguishers, and periodic safety audits',
      'Child protection policy and anti-bullying student support framework',
    ],
    image: VVPS_ASSETS.campusHero,
    imageAlt: 'Secure gated courtyard of Vikas Valley Public School',
    specLabel: 'Access Control & Fire Safety',
  },
];

export const ACADEMIC_WINGS: AcademicWing[] = [
  {
    id: 'foundational',
    title: 'Foundational Stage (Pre-Primary)',
    grades: 'Nursery · KG',
    subtitle: 'Joyful Inquiry, Phonics & Sensory Discovery',
    summary:
      'Guided by NEP 2020 foundational principles, early learners develop language readiness, number sense, motor coordination, and social confidence through play, storytelling, art, and nature walks.',
    highlights: [
      'Phonemic awareness, bilingual storytelling, and conversational fluency',
      'Tactile Montessori numeracy blocks and pattern recognition',
      'Low student-mentor ratio with gentle emotional care',
      'Observation-based developmental portfolios instead of rote testing',
    ],
    image: VVPS_ASSETS.smartClassroom,
    imageAlt: 'Foundational stage learning environment at Vikas Valley Public School',
  },
  {
    id: 'primary',
    title: 'Primary Wing',
    grades: 'Classes I – V',
    subtitle: 'Building Core Literacy, Numeracy & Curiosity',
    summary:
      'Primary education establishes strong habits in reading comprehension, mathematical reasoning, environmental observation, and creative expression through project-based learning.',
    highlights: [
      'Structured English, Hindi, Mathematics, and Environmental Studies',
      'Weekly library reading hours, coding logic, and visual arts',
      'Continuous formative worksheets and personalized teacher feedback',
      'Foundational public speaking and collaborative house activities',
    ],
    image: VVPS_ASSETS.libraryHall,
    imageAlt: 'Primary students reading in the Vikas Valley library',
  },
  {
    id: 'middle',
    title: 'Middle School',
    grades: 'Classes VI – VIII',
    subtitle: 'Analytical Thinking & Interdisciplinary Exploration',
    summary:
      'Students transition to specialized subject faculty across Sciences, Mathematics, Humanities, Languages, and Computer Science while engaging in laboratory investigations and clubs.',
    highlights: [
      'Dedicated Physics, Chemistry, Biology, and Computer lab practicals',
      'Third-language exposure, debate, and analytical writing workshops',
      'Periodic diagnostic assessments with transparent parent progress reviews',
      'STEM tinkering, Eco-Club fieldwork, and leadership prefectships',
    ],
    image: VVPS_ASSETS.scienceLab,
    imageAlt: 'Middle school students performing lab experiments',
  },
  {
    id: 'secondary',
    title: 'Secondary School',
    grades: 'Classes IX – X',
    subtitle: 'Board Readiness & Deep Conceptual Mastery',
    summary:
      'Rigorous academic mentoring prepares students for board examinations through structured syllabus pacing, sample-paper clinics, lab journals, and individualized remediation.',
    highlights: [
      'Comprehensive board-aligned curriculum with internal practical assessments',
      'Regular mock evaluations, doubt-clearing clinics, and study guides',
      'Career awareness sessions introducing Senior Secondary pathways',
      'Balanced athletics and wellness scheduling to prevent exam burnout',
    ],
    image: VVPS_ASSETS.smartClassroom,
    imageAlt: 'Secondary students attending an interactive smart classroom session',
  },
  {
    id: 'senior-secondary',
    title: 'Senior Secondary Wing',
    grades: 'Classes XI – XII',
    subtitle: 'Specialized Streams & University Preparation',
    summary:
      'Focused specialization in Science, Commerce, and Humanities streams (configurable in School Academic Catalog) pairing deep subject scholarship with research projects and career guidance.',
    highlights: [
      'Stream options: Science (PCM/PCB), Commerce & Humanities (Editable in CMS)',
      'Advanced laboratory experimentation, seminars, and project viva prep',
      'University entrance orientation and academic portfolio counselling',
      'Dedicated mentorship from senior postgraduate faculty',
    ],
    image: VVPS_ASSETS.campusHero,
    imageAlt: 'Senior Secondary academic wing at Vikas Valley Public School',
  },
];

export const STUDENT_LIFE_SECTIONS: StudentLifeCategory[] = [
  {
    id: 'sports',
    title: 'Sports & Athletics',
    kicker: 'Physical Vitality',
    summary: 'Structured morning conditioning, inter-house championships, and coaching across track and team sports.',
    activities: ['Track & Field Athletics', 'Football & Basketball', 'Cricket Practice Nets', 'Yoga & Mindfulness', 'Chess & Table Tennis'],
  },
  {
    id: 'cultural',
    title: 'Cultural & Performing Arts',
    kicker: 'Creative Expression',
    summary: 'Opportunities for every student to explore music, classical & folk dance, theatre, and visual design.',
    activities: ['Annual Cultural Confluence', 'Vocal & Instrumental Music', 'Drama & Stagecraft', 'Fine Arts & Pottery Studio'],
  },
  {
    id: 'competitions',
    title: 'Academic & Literary Competitions',
    kicker: 'Intellectual Poise',
    summary: 'House-level and inter-school forums that sharpen argumentation, scientific presentation, and rapid thinking.',
    activities: ['Parliamentary Debate & Elocution', 'Mathematics & Science Olympiads', 'Quiz Bowls & Spelling Bees', 'Coding & Robotics Hackathons'],
  },
  {
    id: 'celebrations',
    title: 'National & Cultural Celebrations',
    kicker: 'Community Spirit',
    summary: 'Thoughtful assemblies and festivals celebrating India’s heritage, scientific temper, and civic values.',
    activities: ['Independence & Republic Day Parades', 'National Science Day Expo', 'Teachers’ Day & Founder’s Assembly', 'Earth Day Green Drives'],
  },
  {
    id: 'trips',
    title: 'Educational Trips & Field Studies',
    kicker: 'Experiential Discovery',
    summary: 'Supervised museum visits, science centre workshops, ecological trails, and heritage excursions.',
    activities: ['Science Museum & Planetarium Visits', 'Botanical & Ecological Field Trails', 'Historical Monument Studies', 'Community Service Outreach'],
  },
  {
    id: 'clubs',
    title: 'Clubs & Student Societies',
    kicker: 'Student Leadership',
    summary: 'Weekly club hours led by faculty mentors and student secretaries to pursue specialized interests.',
    activities: ['Valley STEM & Robotics Club', 'Green Valley Eco-Society', 'Editorial & Literary Guild', 'Visual Arts & Photography Circle'],
  },
];

export const DISCLOSURE_PLACEHOLDER_DOCS = [
  {
    id: 'disc-aff',
    category: 'Statutory & Affiliation',
    title: 'Board Affiliation / Extension Certificate',
    status: '[Editable Placeholder — Upload / Link Official PDF in Admin CMS]',
    note: 'Replace with verified affiliation certificate once uploaded by School Administration.',
  },
  {
    id: 'disc-trust',
    category: 'Statutory & Affiliation',
    title: 'Society / Trust Registration Deed',
    status: '[Editable Placeholder — Confirm Managing Trust Record]',
    note: 'Upload registered trust/society deed in Downloads & CMS.',
  },
  {
    id: 'disc-noc',
    category: 'Statutory & Affiliation',
    title: 'State Education Department NOC & Recognition Certificate',
    status: '[Editable Placeholder — Awaiting Official Upload]',
    note: 'Required statutory recognition under RTE norms.',
  },
  {
    id: 'disc-building',
    category: 'Safety & Infrastructure',
    title: 'Building Safety & Structural Stability Certificate',
    status: '[Editable Placeholder — Awaiting Official Upload]',
    note: 'Issued by competent municipal/PWD authority.',
  },
  {
    id: 'disc-fire',
    category: 'Safety & Infrastructure',
    title: 'Valid Fire Safety Certificate',
    status: '[Editable Placeholder — Awaiting Official Upload]',
    note: 'Periodic renewal verified by Fire Services.',
  },
  {
    id: 'disc-water',
    category: 'Safety & Infrastructure',
    title: 'Safe Drinking Water & Sanitation Certificate',
    status: '[Editable Placeholder — Awaiting Official Upload]',
    note: 'Health and hygiene compliance record.',
  },
  {
    id: 'disc-smc',
    category: 'Governance & Academics',
    title: 'School Management Committee (SMC) & PTA Roster',
    status: '[Editable Placeholder — Manage Roster in Admin CMS]',
    note: 'Annual committee composition.',
  },
];
