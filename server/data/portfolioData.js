export const portfolioData = {
  profile: {
    name: 'Aditya Sood',
    firstName: 'Aditya',
    lastName: 'Sood',
    initials: 'AS',
    role: 'Software Engineer',
    tagline:
      'I engineer high-craft full-stack web products, resilient Node.js APIs, and fluid scroll-driven interfaces built for real-world scale.',
    statement:
      'I architect software where engineering rigor meets editorial craft. From distributed Node.js backends to tactile React interfaces, every millisecond and every pixel is intentional.',
    location: 'Available Worldwide',
    availability: 'Available for Full-Time & Capstone Roles',
    university: 'Software Engineering · Full-Stack Systems',
    email: 'aditya.sood@example.com',
    github: 'https://github.com/adityasood',
    linkedin: 'https://linkedin.com/in/adityasood',
    website: 'https://adityasood.dev',
    bio: [
      'I am Aditya Sood, a software engineer focused on building fast, reliable, and deeply interactive full-stack systems. I specialize in turning complex engineering problems into crisp, effortless digital experiences.',
      'This portfolio runs as a production-grade monolithic React + Node.js application — a single Express server powers the live REST API, persists interactive state (project appreciations, visitor counts, and contact submissions), and serves the compiled Vite frontend.',
    ],
    highlights: [
      { label: 'Projects Shipped', value: 14, suffix: '+' },
      { label: 'Git Commits', value: 680, suffix: '+' },
      { label: 'API Uptime', value: 99.9, suffix: '%', decimals: 1 },
      { label: 'Lighthouse Score', value: 98, suffix: '' },
    ],
  },

  projects: [
    {
      id: 'pulseboard',
      index: '01',
      title: 'PulseBoard',
      subtitle: 'Real-time distributed telemetry & observability platform',
      category: 'Full-Stack',
      year: '2026',
      featured: true,
      initialLikes: 54,
      image: '/images/project-pulseboard.jpg',
      accent: 'from-[#1a1310] via-[#4a2315] to-[#d95f30]',
      summary:
        'A full-stack telemetry suite aggregating live latency, throughput, and error budgets across distributed microservice nodes with smooth time-series scrubbing.',
      challenge:
        'Legacy monitoring dashboards depended on polling and heavy reloads, masking transient latency spikes during high-traffic load tests.',
      solution:
        'Built an event-driven Node.js ingestion pipeline with rolling memory windows, WebSocket push updates, and memoized React charts holding steady at 60 FPS under 2,000 events/sec.',
      metrics: [
        { label: 'Latency', value: '< 18 ms' },
        { label: 'Throughput', value: '2k ev/s' },
        { label: 'Frame Rate', value: '60 FPS' },
      ],
      stack: ['React', 'Node.js', 'Express', 'WebSockets', 'PostgreSQL', 'Tailwind CSS'],
      architecture: [
        'Ingestion API validates batch payloads with strict schema guards',
        'Ring-buffer aggregator computes p50 / p95 / p99 in real time',
        'React dashboard streams deltas with hardware-accelerated transitions',
      ],
      repoUrl: 'https://github.com/adityasood/pulseboard',
      liveUrl: 'https://pulseboard.adityasood.dev',
    },
    {
      id: 'studyforge',
      index: '02',
      title: 'StudyForge AI',
      subtitle: 'Adaptive knowledge-graph & spaced-repetition workspace',
      category: 'AI / ML',
      year: '2026',
      featured: true,
      initialLikes: 67,
      image: '/images/project-studyforge.jpg',
      accent: 'from-[#121212] via-[#2b1f1a] to-[#b85028]',
      summary:
        'Transforms dense engineering papers and lecture slides into interactive concept graphs, smart quizzes, and spaced-repetition mastery tracks.',
      challenge:
        'Students and engineers struggled to distill 60-page technical specifications into structured active-recall study plans.',
      solution:
        'Engineered a semantic chunking pipeline paired with an SM-2 scheduler and an interactive force-directed graph canvas in the browser.',
      metrics: [
        { label: 'Active Users', value: '340+' },
        { label: 'Recall Lift', value: '+29%' },
        { label: 'Parse Time', value: '1.4 s' },
      ],
      stack: ['React', 'Node.js', 'Python', 'Vector Search', 'Framer Motion'],
      architecture: [
        'Document parser extracts semantic headings and linked definitions',
        'Express gateway orchestrates scheduling & user progress persistence',
        'Interactive graph view renders prerequisite pathways smoothly',
      ],
      repoUrl: 'https://github.com/adityasood/studyforge',
      liveUrl: 'https://studyforge.adityasood.dev',
    },
    {
      id: 'chronos-kv',
      index: '03',
      title: 'ChronosKV',
      subtitle: 'Log-structured key-value storage engine & WAL inspector',
      category: 'Systems',
      year: '2025',
      featured: true,
      initialLikes: 43,
      image: '/images/project-chronos.jpg',
      accent: 'from-[#0d0d0d] via-[#261c17] to-[#904830]',
      summary:
        'An embedded LSM-tree database engine featuring write-ahead logging, bloom filters, compaction visualizations, and an interactive browser debugger.',
      challenge:
        'Storage internals are notoriously opaque without a real-time lens into memtable flushes and SSTable compaction.',
      solution:
        'Implemented core engine primitives in TypeScript and Node.js with deterministic state snapshots and a step-by-step React compaction visualizer.',
      metrics: [
        { label: 'Write Ops', value: '85k/s' },
        { label: 'False Pos.', value: '< 1.2%' },
        { label: 'Coverage', value: '94%' },
      ],
      stack: ['TypeScript', 'Node.js', 'React', 'LSM-Tree', 'Jest'],
      architecture: [
        'Append-only WAL guarantees crash-safe durable writes',
        'Sorted memtable flushes asynchronously to immutable SSTables',
        'Browser debugger replays compaction frames with timeline scrubbing',
      ],
      repoUrl: 'https://github.com/adityasood/chronos-kv',
      liveUrl: 'https://chronoskv.adityasood.dev',
    },
    {
      id: 'atelier-ui',
      index: '04',
      title: 'Atelier Kit',
      subtitle: 'Motion-first accessible React design system',
      category: 'UI / UX',
      year: '2025',
      featured: false,
      initialLikes: 51,
      image: null,
      accent: 'from-[#181614] via-[#3c271c] to-[#d95f30]',
      summary:
        'A token-driven UI library of 32 WAI-ARIA compliant React components featuring spring physics, focus traps, keyboard navigation, and zero-runtime CSS variables.',
      challenge:
        'Cross-functional teams kept rebuilding modals, tabs, and command palettes with inconsistent keyboard handling and contrast.',
      solution:
        'Authored modular primitives with automated contrast audits, reduced-motion respect, and interactive documentation sandboxes.',
      metrics: [
        { label: 'Components', value: '32' },
        { label: 'WCAG', value: 'AAA' },
        { label: 'Gzipped', value: '14 kB' },
      ],
      stack: ['React', 'Tailwind CSS', 'Framer Motion', 'Storybook', 'ARIA'],
      architecture: [
        'Semantic CSS variables drive instant dark & light themes',
        'Composable hook layer handles focus restoration and Escape keys',
        'Automated CI enforces tree-shaking and bundle budgets',
      ],
      repoUrl: 'https://github.com/adityasood/atelier-ui',
      liveUrl: 'https://atelier.adityasood.dev',
    },
    {
      id: 'campus-mesh',
      index: '05',
      title: 'Relay Events',
      subtitle: 'Unified campus & developer community platform',
      category: 'Full-Stack',
      year: '2025',
      featured: false,
      initialLikes: 38,
      image: null,
      accent: 'from-[#10100f] via-[#352016] to-[#c44c22]',
      summary:
        'Consolidates fragmented event schedules into a single fast calendar with live team matching, QR check-in passes, and organizer insights.',
      challenge:
        'Event updates were scattered across four chat channels, hurting turnout and creating scheduling conflicts.',
      solution:
        'Delivered a unified Express REST API with role-based permissions, `.ics` calendar exports, and instant client-side tag filtering.',
      metrics: [
        { label: 'Groups', value: '18' },
        { label: 'Check-ins', value: '1.2k' },
        { label: 'Uptime', value: '99.9%' },
      ],
      stack: ['React', 'Node.js', 'Express', 'REST API', 'SQLite'],
      architecture: [
        'Normalized relational schema handles recurring schedules cleanly',
        'Single-container monolith simplifies self-hosted deployments',
        'Responsive mobile layout supports one-handed QR check-ins',
      ],
      repoUrl: 'https://github.com/adityasood/relay-events',
      liveUrl: 'https://relay.adityasood.dev',
    },
    {
      id: 'vision-sort',
      index: '06',
      title: 'EdgeVision',
      subtitle: 'Quantized real-time inference pipeline & kiosk display',
      category: 'AI / ML',
      year: '2024',
      featured: false,
      initialLikes: 45,
      image: null,
      accent: 'from-[#0e0d0d] via-[#2b1a13] to-[#a64422]',
      summary:
        'Lightweight INT8 convolutional classifier paired with a live Node.js relay and high-contrast React confidence monitor running on edge hardware.',
      challenge:
        'Standard vision models exceeded memory and thermal limits on compact campus kiosk devices.',
      solution:
        'Quantized a MobileNet backbone to INT8 and streamed top-3 probability breakdowns over a compact Node.js relay to the React UI.',
      metrics: [
        { label: 'Accuracy', value: '93.4%' },
        { label: 'Inference', value: '42 ms' },
        { label: 'Size', value: '4.1 MB' },
      ],
      stack: ['Python', 'TensorFlow Lite', 'Node.js', 'React', 'Docker'],
      architecture: [
        'Quantized edge worker emits compact classification packets',
        'Node.js relay logs daily analytics for reporting dashboards',
        'High-contrast React display guides users with instant feedback',
      ],
      repoUrl: 'https://github.com/adityasood/edge-vision',
      liveUrl: 'https://edgevision.adityasood.dev',
    },
  ],

  skills: [
    {
      domain: 'Frontend',
      index: '01',
      description: 'High-craft responsive interfaces, design systems, and scroll choreography.',
      items: [
        { name: 'React 19 & Hooks', level: 95, note: 'Architecture, perf, state' },
        { name: 'JavaScript (ES2025)', level: 94, note: 'Async, modules, DOM' },
        { name: 'TypeScript', level: 88, note: 'Strict typing & generics' },
        { name: 'Tailwind CSS', level: 95, note: 'Tokens & fluid layouts' },
        { name: 'Framer Motion', level: 91, note: 'Scroll parallax & springs' },
        { name: 'HTML5 & Accessibility', level: 92, note: 'Semantics & WAI-ARIA' },
      ],
    },
    {
      domain: 'Backend',
      index: '02',
      description: 'Resilient Node.js services, secure REST APIs, and durable persistence.',
      items: [
        { name: 'Node.js Runtime', level: 92, note: 'Streams, async I/O, ESM' },
        { name: 'Express.js', level: 92, note: 'Routing, middleware, SPA' },
        { name: 'REST API Design', level: 90, note: 'Validation & contracts' },
        { name: 'PostgreSQL / SQL', level: 84, note: 'Indexing & schemas' },
        { name: 'WebSockets / SSE', level: 80, note: 'Real-time pipelines' },
        { name: 'Security & Auth', level: 82, note: 'JWT, CORS, sanitization' },
      ],
    },
    {
      domain: 'Data & AI',
      index: '03',
      description: 'Applied machine learning and intelligent tooling integrated into web apps.',
      items: [
        { name: 'Python', level: 86, note: 'Automation & APIs' },
        { name: 'RAG & Vector Search', level: 82, note: 'Chunking & retrieval' },
        { name: 'TensorFlow Lite', level: 74, note: 'Quantized edge inference' },
        { name: 'Data Visualization', level: 85, note: 'Interactive charts & SVG' },
      ],
    },
    {
      domain: 'Systems & DevOps',
      index: '04',
      description: 'Reproducible builds, CI/CD pipelines, testing, and cloud readiness.',
      items: [
        { name: 'Git & GitHub Actions', level: 92, note: 'CI/CD & reviews' },
        { name: 'Vite & Build Systems', level: 90, note: 'HMR, proxying, bundling' },
        { name: 'Docker', level: 79, note: 'Multi-stage builds' },
        { name: 'Linux & Shell', level: 86, note: 'Scripting & ops' },
        { name: 'Testing (Jest / Vitest)', level: 82, note: 'Unit & API suites' },
      ],
    },
  ],

  coursework: [
    'Data Structures & Algorithms',
    'Operating Systems',
    'Database Internals',
    'Distributed Systems',
    'Software Architecture',
    'Web Engineering',
    'Human-Computer Interaction',
    'Computer Networks',
  ],

  timeline: [
    {
      id: 'exp-1',
      type: 'Experience',
      period: '2025 — PRESENT',
      title: 'Software Engineer',
      organization: 'Full-Stack Product & Platform Engineering',
      location: 'Remote / Hybrid',
      summary:
        'Architecting responsive React interfaces and scalable Node.js REST services, improving API p95 latency by 34% via indexing, caching, and compression.',
      tags: ['React', 'Node.js', 'PostgreSQL'],
    },
    {
      id: 'edu-1',
      type: 'Education',
      period: '2023 — 2027',
      title: 'B.Sc. in Computer Science / Software Engineering',
      organization: 'University Honors Track',
      location: 'Campus',
      summary:
        'Focused on Software Engineering, Distributed Systems, Algorithms, and Human-Computer Interaction. Final-year capstone built as this monolithic web platform.',
      tags: ['Capstone', 'Algorithms', 'HCI'],
    },
    {
      id: 'awd-1',
      type: 'Achievement',
      period: '2025',
      title: '1st Place — Annual University Hackathon',
      organization: 'Hackathon Finals',
      location: 'Main Campus',
      summary:
        'Led engineering to deliver StudyForge AI in 36 hours, earning Best Technical Implementation and Audience Choice.',
      tags: ['Architecture', 'AI/ML', 'Full-Stack'],
    },
    {
      id: 'exp-2',
      type: 'Experience',
      period: '2024 — 2025',
      title: 'Teaching Assistant — Web Engineering',
      organization: 'Department of Computer Science',
      location: 'On Campus',
      summary:
        'Mentored 90+ students through JavaScript fundamentals, React architecture, and Express REST API workshops.',
      tags: ['Mentoring', 'React', 'Express'],
    },
    {
      id: 'awd-2',
      type: 'Achievement',
      period: '2024',
      title: 'Dean’s List for Academic Excellence',
      organization: 'Faculty of Informatics',
      location: 'On Campus',
      summary:
        'Recognized in the top 5% cohort for excellence across Software Engineering, Systems, and Discrete Mathematics.',
      tags: ['Top 5%', 'Merit Award'],
    },
  ],
};
