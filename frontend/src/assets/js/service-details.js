/* Extra content for the "Read more" panels on the home strip and the services page.
   Matched to a service by its title (same idea as the photos), so it keeps working if you edit prices or small wording in the admin.
   To change a text, edit it here. `repair: true` adds the estimate and repair-warranty tags. */
(function () {
  const AC_EST = 'The technician shares an estimate before any repair work begins, and work starts only after you approve it.';
  const D = {
    acGen: { over: 'A routine service keeps your split AC cooling properly and helps avoid a breakdown in peak summer. Dust on the filters and coil is the most common reason an AC cools slowly or uses more electricity.',
      why: ['Cooling takes longer than it used to', 'Airflow from the vents feels weak', 'A stale or musty smell when the AC starts', 'A full season has passed since the last service'],
      steps: ['Check the unit, remote settings and how it runs', 'Foam wash of the filters and coil', 'Drain line check so water drains freely', 'Gas pressure check', 'Cooling performance test before we leave'],
      note: 'A general service before summer and another mid-season is a good habit, and more often in dusty areas or for ACs that run all day. If a fault turns up, you get an estimate first.' },
    acDeep: { over: 'Deep cleaning is for ACs with heavy dust, poor airflow or a smell that a normal service does not fix. A high-pressure jet wash reaches the parts that foam cleaning cannot.',
      why: ['Weak airflow even with clean filters', 'Water dripping or ice forming on the indoor unit', 'A strong smell, or visible dirt on the coil and blower', 'The AC has never been deep cleaned since it was installed'],
      steps: ['Jet pump wash of the indoor unit', 'Outdoor condenser wash', 'Drain tray cleaning', 'Test run after the service to confirm cooling and drainage'],
      note: 'It helps if you clear some space below the indoor unit before the visit. The visit takes longer than a general service, so plan for around 75 to 90 minutes.' },
    acWin: { over: 'Window ACs collect dust quickly because the coil and blower sit right behind the front grille. A proper clean brings back cooling and cuts the noise.',
      why: ['Noisy blower or rattling sound', 'Weak cooling or frost on the coil', 'Water dripping inside the room', 'A dusty smell when the AC runs'],
      steps: ['Filter and coil cleaning', 'Blower and fan check', 'Gas pressure check', 'Cooling test after the service'],
      note: 'A window AC that is serviced at the start of the season usually runs quieter and cools faster for the rest of it.' },
    acRepair: { over: 'Use this when your AC is not cooling, will not switch on or behaves oddly and you are not sure why. The technician finds the actual fault first, so you pay only for what the AC needs.', repair: true,
      why: ['No cooling or weak cooling', 'The AC will not start or the remote does not respond', 'Unusual noise, burning smell or tripping of the MCB', 'An error code or blinking light on the indoor unit'],
      steps: ['Listen to the problem and check how the AC runs', 'Full diagnosis of the indoor and outdoor unit', 'Written estimate for any repair', 'Minor fixes done on the spot', 'Test run after the repair'],
      note: AC_EST },
    acLeak: { over: 'Water dripping from the indoor unit is usually a blocked drain or a tray that is not sloping correctly. It is worth fixing early because it can stain walls and damage furniture.', repair: true,
      why: ['Water dripping from the indoor unit or the pipe', 'A wet wall or floor below the AC', 'Ice on the indoor unit or the pipe', 'A gurgling sound from the drain'],
      steps: ['Drain pipe flush to clear the blockage', 'Tray and slope check', 'Leak test with the AC running', 'Check for other causes such as dirty filters or low gas'],
      note: 'If the cause is something other than the drain, such as low gas, the technician tells you and shares a separate estimate.' },
    acPcb: { over: 'The control board and sensors decide how your AC runs. When one of them fails, the AC can behave strangely even though the cooling parts are fine.', repair: true,
      why: ['The AC turns off or restarts by itself', 'The display is blank or the remote has no effect', 'Error codes keep appearing', 'The outdoor unit does not start although the indoor unit is on'],
      steps: ['Board diagnosis', 'Sensor and connection check', 'Estimate shared before any repair', 'Repair or replacement, then a test run'],
      note: 'The price depends on the fault and the AC model, so this service is quoted after inspection.' },
    acComp: { over: 'A failed capacitor, fan motor, blower motor or compressor stops the AC from cooling. Confirming which part has failed avoids replacing parts that are fine.', repair: true,
      why: ['The outdoor fan is not spinning', 'A humming sound but no cooling', 'The AC starts and stops again, or trips the MCB', 'Unusual noise from the outdoor unit'],
      steps: ['Fault confirmation', 'Motor and capacitor testing', 'Parts quote shared in advance', 'Replacement and testing after repair'],
      note: 'Parts warranty applies where available for the part fitted. The final price depends on the part and the AC model.' },
    acGas: { over: 'Gas does not get used up in an AC. If the gas is low, there is a leak somewhere, so the leak is found and fixed first and only then is the gas refilled.', repair: true,
      why: ['Cooling has become weak, or the air is only slightly cool', 'Ice on the pipes or the outdoor valve', 'Gas has needed topping up more than once', 'A hissing sound near the pipes'],
      steps: ['Leak test to find where the gas escapes', 'Leak repair', 'Gas refill (R32, R410A or R22 as per your AC)', 'Cooling test after the refill'],
      note: 'The price shown is a starting price. The final amount depends on where the leak is and how much gas your AC takes.' },
    acIn: { over: 'A proper installation sets the AC up to cool well and last longer. Good piping, a vacuum before the gas is opened and a level mount make a real difference.',
      why: ['You bought a new split AC', 'You have moved home and want the AC fitted again', 'You want the AC moved to another room'],
      steps: ['Indoor and outdoor unit mounting', 'Piping connection', 'Vacuum and gas check', 'Demo and test run'],
      note: 'Please keep the wall, outdoor space and power point ready before the visit. If extra piping, a stand or wiring is needed, it is discussed before the work starts.' },
    acUn: { over: 'Safe removal of a split or window AC so it can be moved, stored or fitted again elsewhere. The gas is pumped down first so nothing is released into the air.',
      why: ['You are moving home and taking the AC with you', 'You are replacing the AC with a new one', 'The AC is being stored or sold'],
      steps: ['Gas pump-down', 'Careful dismantling of the indoor and outdoor unit', 'Packing support'],
      note: 'If you are shifting the AC, you can book the installation at the new place as a separate service.' },
    amc: { over: 'An Annual Maintenance Contract covers scheduled services through the year with priority support, so the AC is looked after before problems show up.', whyTitle: 'Who it suits',
      why: ['Homes and offices where the AC runs most of the day', 'Anyone who forgets to book a service before summer', 'People who want quicker visits when something goes wrong'],
      steps: ['Call us to discuss the number of ACs and the type of plan', 'The plan and visit schedule are agreed', 'Services are done through the year as scheduled', 'Priority visits when you call about a problem'],
      note: 'Plans differ by the number and type of ACs, so please call us for the details.' },
    wmRepair: { over: 'We repair front-load and top-load washing machines at your doorstep. The technician finds the real fault first and shares an estimate before any repair begins.', repair: true,
      why: ['No power or the machine will not start', 'Water not draining or not filling', 'The drum is not spinning, or it vibrates hard', 'Leakage, loud noise or an error code'],
      steps: ['Check the symptoms and any error code', 'Inspect the drain, motor, door lock and connections', 'Estimate shared before the repair', 'Repair and a test run'],
      note: 'Machines that are out of warranty can be repaired too. Repair time depends on the fault and on whether the spare part is available.' },
    wmPcb: { over: 'The control board runs your washing machine. When it fails, the machine can stop responding, show errors or refuse to run, even though the motor and drum are fine.', repair: true,
      why: ['A blank display or buttons that do nothing', 'Error codes that keep returning', 'The machine stops in the middle of a cycle', 'The motor does not run although there is power'],
      steps: ['Board diagnosis', 'Power supply and connection checks', 'Repair or replacement advised based on the condition of the board', 'Test run after the work'],
      note: 'The estimate is shared before any work starts, and the final cost depends on the machine model and the fault.' },
    wmDrum: { over: 'Detergent residue, limescale and dirt build up inside the drum and behind it over time. A drum cleaning keeps the machine fresh and the laundry cleaner.',
      why: ['A musty smell from the drum or the door seal', 'Black residue or limescale inside the drum', 'Clothes come out smelling stale', 'The machine has not been cleaned for several months'],
      steps: ['Inspect the drum, door seal and detergent drawer', 'Clean the drum and the parts that collect buildup', 'Rinse and run a test cycle'],
      note: 'Cleaning every few months helps, especially in areas with hard water or if the machine is used daily.' },
    wmIn: { over: 'Whether the machine is new or you have just moved home, proper installation avoids leaks and vibration from day one.',
      why: ['You bought a new washing machine', 'You moved to a new home', 'The machine needs to be connected again after shifting'],
      steps: ['Water inlet connection', 'Drainage hose set up', 'Power connection', 'Levelling and a test run'],
      note: 'Please keep the water tap, drain point and power socket ready before the visit. Installation and shifting help is subject to availability.' },
    wmUn: { over: 'Safe disconnection and removal of a front-load or top-load washing machine so that it can be moved, stored or replaced.',
      why: ['You are moving home', 'You are replacing the machine', 'The machine is being stored or sold'],
      steps: ['Disconnect the water inlet', 'Disconnect the drainage hose and the power connection', 'Careful removal of the machine from its position'],
      note: 'Suitable for compatible front-load and top-load machines. You can book installation at the new place separately.' },
    wmMaint: { over: 'Regular maintenance catches small problems early, such as odd sounds, slow draining or vibration, before they turn into a bigger repair.',
      why: ['Unusual sounds while washing or spinning', 'Water leakage or slow drainage', 'Heavy vibration or spin problems', 'A machine that is used every day'],
      steps: ['Inspection of the machine', 'Cleaning', 'Troubleshooting of anything unusual', 'Preventive checks to help maintain performance'],
      note: 'This is a good fit for machines that are used often or have not been checked for a long time.' },
    wmCab: { over: 'A rusted, dented or broken body panel can make the machine noisy and unsafe to run. The panels can be replaced when the model and the spare part allow.',
      why: ['Rust or holes in the body panels', 'A broken or loose panel', 'Rattling noise from the body while the machine runs'],
      steps: ['Inspection of the machine', 'Estimate shared before the work starts', 'Replacement of the damaged panels', 'Test run after fitting'],
      note: 'Replacement is subject to model compatibility and spare-part availability, so this service is quoted after inspection.' },
    wdRepair: { over: 'For washer and dryer units, we repair common problems on both the washing and the drying side, at your doorstep.', repair: true,
      why: ['No power, or the machine will not start', 'Water not draining or the drum not spinning', 'Clothes come out damp because there is no heating', 'Noise, vibration or an error code'],
      steps: ['Check the symptoms and any error code', 'Inspect the washing and drying parts', 'Estimate shared before the repair', 'Repair and a test run'],
      note: 'Repair time depends on the issue and on spare-part availability. The technician tells you the expected time after inspection.' },
    dryer: { over: 'We inspect and repair dryers with heating, drying, spinning, noise and power problems, for compatible models, at your doorstep.', repair: true,
      why: ['Clothes stay damp or take far too long to dry', 'The dryer is not heating', 'Loud noise or the drum is not turning', 'No power, or it stops in the middle of a cycle'],
      steps: ['Check power and settings', 'Inspect the heating parts and the airflow path', 'Estimate shared before the repair', 'Repair and a test run'],
      note: 'Cleaning the lint filter after every load keeps the airflow good and helps the dryer last longer.' }
  };
  /* ---- approximate rate guide for washing machines (common parts and repairs; final amount confirmed after inspection) ---- */
  const G = (t, rows) => ({ t, rows });
  const RATE_NOTE = 'Approximate rates for common parts and repairs. The technician confirms the exact amount for your machine after inspection, before any work starts.';
  D.wmRepair.rateNote = RATE_NOTE;
  D.wmRepair.rates = [
    G('Front-load machines', [['Door lock', 1350], ['Heater', 1000], ['Direct drive motor', 3900], ['AC inlet valve (1 way)', 700], ['Drain pump assembly', 1350], ['Drain pump motor (double way)', 2150], ['Shocker set (2 pieces)', 1550], ['Gasket / door diaphragm', 1550], ['Drum bearing and oil seal, with cleaning', 2500], ['Complete tub and drum assembly', 5850], ['Drain cleaning', 250]]),
    G('Top-load machines', [['Main motor', 1950], ['Drain motor (AC)', 1300], ['Clutch assembly', 3450], ['Door lock', 1250], ['Pulsator with snap', 1050], ['Damper / balancing rods (4)', 1400], ['AC inlet valve (1 way)', 700], ['Capacitor', 450], ['Spin timer', 450], ['V belt', 300], ['Drain valve assembly', 1400], ['Drain case cleaning', 375]]),
    G('Semi-automatic machines', [['Wash motor', 1700], ['Spin motor', 1850], ['Gear box (with pulley)', 1500], ['Heater', 750], ['Wash timer', 750], ['Spin and wash capacitor', 450], ['Spin tub bellow', 475], ['Drain valve assembly', 400], ['Drain case cleaning', 300]])
  ];
  D.wmRepair.why = ['No power, or the machine will not start', 'Water not draining or not filling', 'The drum is not spinning, or clothes come out still wet', 'Leakage from hoses, the pump or the door seal', 'Loud noise or heavy vibration while washing or spinning', 'A door or lid that will not lock, or a control panel that does not respond'];
  D.wmRepair.over = 'We repair front-load, top-load and semi-automatic washing machines at your doorstep. The technician finds the real fault first and shares an estimate before any repair begins, so you know the cost before the work starts.';
  D.wmPcb.rateNote = RATE_NOTE;
  D.wmPcb.rates = [
    G('Front-load machines', [['Repair PCB', 2600], ['Repair inverter PCB', 3000], ['Motor control unit (MCU)', 1400], ['Timer', 2150], ['LVT', 625], ['Re-wiring (heavy damage)', 550]]),
    G('Top-load machines', [['Repair PCB', 1575], ['Inverter PCB repair', 2100], ['LVT', 650], ['Re-wiring (heavy damage)', 600]]),
    G('Semi-automatic machines', [['Repair PCB', 950], ['Replace PCB', 1450], ['New PCB', 1500], ['Re-wiring (heavy damage)', 600]])
  ];
  D.wmCab.rateNote = RATE_NOTE;
  D.wmCab.rates = [
    G('Front-load machines', [['Outer body / cabinet', 3000], ['Outer tub', 2400], ['Back tub (with bearings and seal)', 2800]]),
    G('Top-load machines', [['Outer body / cabinet', 2000], ['Outer tub', 1900], ['Plastic tub', 1850]]),
    G('Semi-automatic machines', [['Outer body / cabinet', 2450], ['Inner body / plastic tub', 2200]])
  ];
  D.wmDrum.rateNote = RATE_NOTE;
  D.wmDrum.rates = [G('Deep cleaning extras', [['Chemical wash with drum dismantling (top-load)', 1000], ['Chemical wash with drum dismantling (front-load)', 1250], ['Descaling powder', 150]])];
  D.wmDrum.note = 'Cleaning every few months helps, especially in areas with hard water or if the machine is used daily. The price shown is for the standard deep clean; a chemical wash that needs the drum taken apart is quoted by machine type, as in the guide above.';
  D.wmIn.note = 'Please keep the water tap, drain point and power socket ready before the visit. Any plumbing or carpentry work that is needed is charged separately, and installation and shifting help is subject to availability.';
  D.wmUn.note = 'Suitable for compatible front-load and top-load machines. Any plumbing or carpentry work that is needed is charged separately. You can book installation at the new place separately.';
  D.wmMaint.benefits = { t: 'Why regular servicing helps', items: ['Wear and tear stays low, so the machine lasts longer', 'Small faults are fixed early, before they turn into costly repairs', 'A clean, well-adjusted machine uses less water and power', 'Mould and bacteria do not build up, so laundry stays fresh', 'Fewer surprise breakdowns, so your laundry routine stays on track', 'Electrical or mechanical hazards are spotted early'] };
  D.wmMaint.note = 'This is a good fit for machines that are used often or have not been checked for a long time. The check-up charge covers the inspection; any spare parts needed are quoted before they are fitted.';

  const RULES = [
    [/washing.*pcb/, D.wmPcb], [/drum/, D.wmDrum], [/washing.*uninstall/, D.wmUn], [/washing.*install/, D.wmIn], [/washing.*maint/, D.wmMaint], [/cabinet/, D.wmCab],
    [/washing/, D.wmRepair], [/washer/, D.wdRepair], [/dryer/, D.dryer], [/gas/, D.acGas], [/water leak/, D.acLeak], [/pcb|electronic/, D.acPcb],
    [/compressor|motor|capacitor/, D.acComp], [/amc|annual maintenance/, D.amc], [/uninstall/, D.acUn], [/install/, D.acIn], [/window/, D.acWin],
    [/deep clean|jet pump/, D.acDeep], [/general service/, D.acGen], [/not working|inspection/, D.acRepair]
  ];
  window.RPC_DETAILS = { find(title) { const t = String(title || '').toLowerCase(), r = RULES.find(([re]) => re.test(t)); return r ? r[1] : null; } };
})();
