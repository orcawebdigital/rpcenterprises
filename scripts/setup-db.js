// Usage: npm run db:setup   -> creates tables, first admin, default settings, services and FAQs (only if empty)
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

(async () => {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME,
    multipleStatements: true, ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : undefined
  });
  await conn.query(fs.readFileSync(path.join(__dirname, '../sql/schema.sql'), 'utf8'));
  console.log('Tables ready.');

  const [[a]] = await conn.query('SELECT COUNT(*) c FROM admins');
  if (!a.c) {
    if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
    const hash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
    await conn.query('INSERT INTO admins (name,email,password_hash) VALUES (?,?,?)',
      [process.env.ADMIN_NAME || 'Admin', process.env.ADMIN_EMAIL.toLowerCase(), hash]);
    console.log('Admin created:', process.env.ADMIN_EMAIL);
  }

  const settings = {
    business_name: 'RPC Enterprises',
    phone: '9326574312',
    whatsapp: '919326574312',
    email: '',
    address: 'Shop No 7, Yog Sankul Society, Maharashtra Nagar, Dombivali West, Maharashtra 421202',
    working_hours: 'Mon–Sun, 9:00 AM – 8:00 PM',
    service_area: 'Dombivli, Kalyan and nearby areas of Maharashtra',
    tagline: 'Expert AC, washing machine and dryer repair at your doorstep.',
    facebook: 'https://www.facebook.com/rpcenterprises/', instagram: 'https://www.instagram.com/rpcenterprises.services/', google_maps: ''
  };
  for (const [k, v] of Object.entries(settings))
    await conn.query('INSERT IGNORE INTO settings (`key`,`value`) VALUES (?,?)', [k, v]);

  const [[s]] = await conn.query('SELECT COUNT(*) c FROM services');
  if (!s.c) {
    // NOTE: prices are sample values. Edit them in Admin > Services before going live.
    const rows = [
      ['AC Service', 'Split AC General Service', 'Indoor and outdoor unit checkup with foam wash of filters and coil.', 'Filter and coil cleaning\nDrain line check\nGas pressure check\nCooling performance test', 599, null, '45–60 min', 1, 1],
      ['AC Service', 'Split AC Deep Cleaning (Jet Pump)', 'High-pressure jet wash of indoor and outdoor units for heavy dust and poor airflow.', 'Jet pump wash of indoor unit\nOutdoor condenser wash\nDrain tray cleaning\nPost-service test', 800, null, '75–90 min', 1, 2],
      ['AC Service', 'Window AC Service', 'Complete cleaning and checkup of window AC.', 'Filter and coil cleaning\nBlower and fan check\nGas pressure check', 499, null, '45 min', 0, 3],
      ['AC Repair', 'AC Not Working – Inspection & Repair', 'Diagnosis of weak or no cooling, or an AC that will not run, with a repair estimate before any work begins.', 'Full diagnosis\nWritten estimate\nMinor fixes included', 350, 'Inspection charge', '30–60 min', 1, 4],
      ['AC Repair', 'AC Water Leakage Repair', 'Clears blocked drain lines and fixes dripping from the indoor unit.', 'Drain pipe flush\nTray and slope check\nLeak test', 350, null, '45–60 min', 0, 5],
      ['AC Repair', 'PCB / Electronics Repair', 'Fault finding and repair for PCB, sensors and remote-related issues.', 'Board diagnosis\nSensor check\nEstimate before repair', null, 'Quote after inspection', 'Varies', 0, 6],
      ['AC Repair', 'Compressor / Motor / Capacitor Replacement', 'Replacement of a failed capacitor, fan motor, blower motor or compressor, with parts warranty where applicable.', 'Fault confirmation\nMotor and capacitor testing\nParts quote in advance\nTesting after repair', null, 'Quote after inspection', 'Varies', 0, 7],
      ['AC Gas', 'AC Gas Leak Fix & Refill', 'Leak detection, brazing and gas refill (R32 / R410A / R22 as per your AC).', 'Leak test\nLeak repair\nGas refill\nCooling test', 2499, 'Starting price', '1–2 hours', 1, 8],
      ['AC Installation', 'Split AC Installation', 'Standard installation with bracket, piping check and vacuum.', 'Indoor and outdoor mounting\nPiping connection\nVacuum and gas check\nDemo and test', 1499, 'Starting price', '2–3 hours', 0, 9],
      ['AC Installation', 'AC Uninstallation', 'Safe removal of split or window AC with gas pump-down.', 'Gas pump-down\nCareful dismantling\nPacking support', 799, null, '1–1.5 hours', 0, 10],
      ['AC Plans', 'Annual Maintenance Contract (AMC)', 'Scheduled services through the year with priority support.', 'Scheduled services\nPriority visits\nCall us for plan details', null, 'Call for plan', 'Yearly', 0, 11],
      ['Washing Machine', 'Washing Machine Repair', 'Get reliable Washing Machine Repair Service at your doorstep. We provide expert repair for front-load and top-load washing machines, including no power, water leakage, drainage, spinning, vibration, noise, and error issues. Fast, convenient home washing machine repair service.', '', 250, null, null, 1, 12],
      ['Washing Machine', 'Washing Machine PCB Repair', 'Get reliable Washing Machine PCB Repair Service at your doorstep. We diagnose and repair PCB-related issues in front-load and top-load washing machines, including power, display, error, motor, and control problems. Professional PCB troubleshooting and maintenance service.', '', 1575, 'Starting price', null, 0, 13],
      ['Washing Machine', 'Washing Machine Drum Cleaning', 'Keep your washing machine clean, fresh, and ready for everyday laundry with a drum cleaning designed for regular machine maintenance. Over time, washing machines can collect detergent residue, dirt, mineral deposits, limescale, and other buildup inside the drum and internal areas.', '', 958, null, null, 0, 14],
      ['Washing Machine', 'Washing Machine Installation', 'Whether you have purchased a new washing machine, moved to a new home, or need help reconnecting your appliance, professional installation can make the setup process easier and more convenient.', '', 359, null, null, 0, 15],
      ['Washing Machine', 'Washing Machine Uninstallation', 'Suitable for compatible front-load and top-load washing machines. The technician can assist with safely disconnecting the water inlet connection, drainage hose, and power connection, followed by careful removal of the appliance from its existing position.', '', 359, null, null, 0, 16],
      ['Washing Machine', 'Washing Machine Maintenance', 'Regular washing machine maintenance is especially useful for appliances that are used frequently. Early identification of unusual sounds, water leakage, drainage problems, excessive vibration, or spinning issues may help prevent minor problems from becoming more complicated.', '', 199, 'Check-up charge', null, 0, 17],
      ['Washing Machine', 'Washing Machine Cabinet Body Replacement', 'Replacement of damaged, rusted or broken cabinet panels, subject to model compatibility and spare-part availability. The technician inspects the machine and shares an estimate before starting the work.', '', null, 'Quote after inspection', null, 0, 18],
      ['Washer & Dryer', 'Washer / Dryer Repair', 'Get reliable Washer & Dryer Repair Service at your doorstep. We repair common washing and drying issues including no power, drainage, spinning, heating, noise, vibration, and error problems. Professional home appliance repair, maintenance, and troubleshooting service.', '', 250, null, null, 0, 19],
      ['Dryer', 'Dryer Repair', 'Get reliable Dryer Repair Service at your doorstep. We provide inspection and repair for dryers with heating, drying, spinning, noise, power, and performance issues. Convenient home dryer repair, troubleshooting, and maintenance service for compatible models.', '', 250, null, null, 1, 20]
    ];
    for (const r of rows)
      await conn.query('INSERT INTO services (category,title,description,includes,price,price_note,duration,is_featured,sort_order) VALUES (?,?,?,?,?,?,?,?,?)',
        [r[0], r[1], r[2], r[3], r[4], r[5], r[6], r[7], r[8]]);
    console.log('Sample services added (edit prices in the admin panel).');
  }

  const [[f]] = await conn.query('SELECT COUNT(*) c FROM faqs');
  if (!f.c) {
    const faqs = [
      ['How do I book a service?', 'Add the services you need to your cart, enter your address and preferred time, and send the request. It opens in WhatsApp so our team can confirm your slot. You can also call RPC Enterprises at 9326574312.'],
      ['Do I pay online?', 'No online payment is needed. You pay after the work is completed, once you are satisfied.'],
      ['Will I know the cost before the work starts?', 'Yes. For repairs, our technician inspects first and shares an estimate. Work starts only after you approve it.'],
      ['Is there a warranty on repairs?', 'Yes. Our repairs come with a 30-day repair warranty.'],
      ['Can I reschedule or cancel?', 'Yes. Message or call us on WhatsApp as early as possible and we will move or cancel your booking.'],
      ['How often should I service my AC?', 'A general service before summer and another mid-season is a good habit, more often in dusty areas or for heavily used ACs.'],
      ['How can I book a washing machine repair service?', 'You can easily book a repair service by calling RPC Enterprises at 9326574312. Our team will assist you with your service request and appointment.'],
      ['Do you provide washing machine installation services?', 'Yes, we provide washing machine installation, uninstallation and shifting assistance, depending on service availability.'],
      ['How much does washing machine repair cost?', 'Repair charges depend on the type of problem, washing machine model and spare parts required. Our technician will inspect the machine and provide an estimate before proceeding with the repair.'],
      ['Do you use genuine spare parts?', 'We provide suitable quality replacement spare parts based on the washing machine model and availability. The replacement details and charges are shared with customers before repair.'],
      ['Do you provide washing machine maintenance services?', 'Yes, we provide washing machine inspection, cleaning, troubleshooting and preventive maintenance services to help maintain machine performance.'],
      ['Which areas do you cover for washing machine repair?', 'RPC Enterprises provides doorstep washing machine repair services in Dombivli, Kalyan and nearby areas of Maharashtra, subject to service availability.'],
      ['Can you repair washing machines that are not under warranty?', 'Yes, we provide repair services for out-of-warranty washing machines across supported brands and models.'],
      ['How long does washing machine repair take?', 'The repair time depends on the issue and availability of spare parts. Our technician will inform you about the expected repair time after inspection.'],
      ['Do you provide washing machine PCB repair services?', 'Yes, RPC Enterprises provides washing machine PCB inspection, troubleshooting and repair services for compatible washing machine models. We diagnose PCB issues and recommend repair or replacement based on the condition of the board.'],
      ['Do you provide washing machine cabinet body replacement services?', 'Yes, RPC Enterprises provides washing machine cabinet body replacement services for damaged, rusted or broken cabinet panels, subject to model compatibility and spare-part availability. Our technician will inspect the machine and provide a repair estimate before starting the work.']
    ];
    let i = 1;
    for (const [q, ans] of faqs) await conn.query('INSERT INTO faqs (question,answer,sort_order) VALUES (?,?,?)', [q, ans, i++]);
  }
  console.log('Database setup complete.');
  await conn.end();
})().catch(e => { console.error('Setup failed:', e.message); process.exit(1); });
