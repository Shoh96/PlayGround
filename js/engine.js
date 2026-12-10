/* Game engine: deterministic-ish simulation of a Douala driving school.
   Pure state transitions only. Rendering lives in ui.js. */

import {
  MAX_DAYS, AP_PER_DAY, START_CASH, RENT_PER_DAY, SERVICE_COST,
  MARKETING_COST, COMPLIANCE_COST, MAX_ROSTER, VEHICLE_CATALOG, UPGRADES,
  FIRST_NAMES, LAST_NAMES, DISTRICTS, EVENT_LIBRARY, TARGETS
} from './data.js';

const SAVE_KEY = 'des-tms-tycoon-v3';
const AVATAR_COLORS = ['#f4b942', '#e4673f', '#5ec2ad', '#83a9d6', '#b39ada', '#e37786', '#83ce92', '#d9a066'];

const rand = (min, max) => min + Math.random() * (max - min);
const ri = (min, max) => Math.floor(rand(min, max + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

function nextId(state, prefix) {
  state.nextId = (state.nextId || 1) + 1;
  return `${prefix}${state.nextId}`;
}

export function money(value) {
  return Math.round(value).toLocaleString('en-US');
}

function fullName(state) {
  const used = new Set([
    ...state.students.map((s) => s.name),
    ...state.instructors.map((s) => s.name),
    ...(state.candidates || []).map((s) => s.name)
  ]);
  for (let i = 0; i < 24; i += 1) {
    const name = `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`;
    if (!used.has(name)) return name;
  }
  return `${pick(FIRST_NAMES)} ${state.nextId}`;
}

function makeVehicle(state, key) {
  const spec = VEHICLE_CATALOG.find((v) => v.key === key) || VEHICLE_CATALOG[0];
  return {
    id: nextId(state, 'v'),
    key: spec.key,
    name: spec.name,
    cls: spec.cls,
    fee: spec.fee,
    upkeep: spec.upkeep,
    accent: spec.accent,
    icon: spec.icon,
    condition: 100,
    lessonsToday: 0
  };
}

function makeInstructor(state, skill = ri(2, 4), fee = 0) {
  const level = clamp(skill, 1, 5);
  return {
    id: nextId(state, 'i'),
    name: fullName(state),
    skill: level,
    salary: 9000 + level * 2200,
    fee,
    energy: 100,
    lessonsToday: 0,
    accent: pick(AVATAR_COLORS)
  };
}

function makeCandidate(state) {
  const skill = ri(1, 5);
  return {
    id: nextId(state, 'c'),
    name: fullName(state),
    skill,
    salary: 9000 + skill * 2200,
    fee: 55000 + skill * 16000,
    accent: pick(AVATAR_COLORS)
  };
}

function bestFee(state, cls) {
  const fees = state.vehicles.filter((v) => v.cls === cls).map((v) => v.fee);
  return fees.length ? Math.max(...fees) : (cls === 'truck' ? 68000 : 30000);
}

function makeStudent(state, opts = {}) {
  const hasTruck = state.vehicles.some((v) => v.cls === 'truck');
  const cls = opts.cls || (hasTruck && Math.random() < 0.22 ? 'truck' : 'car');
  const patience = ri(5, 7) + (state.flags.sms ? 1 : 0);
  let prepaid = false;
  let prepaidAmount = 0;

  if (state.flags.annual && Math.random() < 0.25) {
    prepaid = true;
    prepaidAmount = Math.round((bestFee(state, cls) * 4 * 0.9) / 500) * 500 + 4000;
    state.cash += prepaidAmount;
    state.revenue += prepaidAmount;
  }

  return {
    id: nextId(state, 's'),
    name: opts.name || fullName(state),
    district: pick(DISTRICTS),
    cls,
    progress: 0,
    lessons: 0,
    patience,
    patienceMax: patience,
    satisfaction: ri(55, 85),
    receivable: 0,
    wallet: ri(35, 95),
    prepaid,
    prepaidAmount,
    joined: state.day,
    accent: pick(AVATAR_COLORS)
  };
}

function addLog(state, text, tone = 'info', icon = 'spark') {
  state.log.unshift({ id: nextId(state, 'l'), day: state.day, text, tone, icon });
  state.log = state.log.slice(0, 60);
}

export function createGame() {
  const state = {
    version: 3,
    day: 1,
    cash: START_CASH,
    rep: 45,
    compliance: 65,
    ap: AP_PER_DAY,
    vehicles: [],
    instructors: [],
    students: [],
    candidates: [],
    grads: 0,
    lost: 0,
    lessons: 0,
    revenue: 0,
    spend: 0,
    dayRev: 0,
    daySpend: 0,
    dayLessons: 0,
    dayGrads: 0,
    effects: [],
    log: [],
    history: [],
    flags: {},
    muted: false,
    ended: null,
    nextId: 1,
    seeded: 0
  };

  state.vehicles.push(makeVehicle(state, 'corolla'));
  state.vehicles.push(makeVehicle(state, 'corolla'));
  state.instructors.push(makeInstructor(state, 3));
  state.instructors.push(makeInstructor(state, 2));

  for (let i = 0; i < 3; i += 1) state.students.push(makeStudent(state));

  state.candidates = [makeCandidate(state), makeCandidate(state), makeCandidate(state)];

  addLog(state, 'Month one opens. Three learners are already waiting on the board.', 'info', 'calendar');
  addLog(state, 'Fleet checked in: 2 Toyota Corollas, both roadworthy.', 'info', 'car');
  addLog(state, 'Tip: teach lessons to earn cash, then clear all four targets by day 30.', 'info', 'help');

  return state;
}

/* ---------------- selectors ---------------- */

export const hasEffect = (state, id) => state.effects.some((e) => e.id === id && e.daysLeft > 0);
export const maxAp = (state) => AP_PER_DAY + (state.flags.analytics ? 1 : 0);

export function instructorAvailable(instructor) {
  return instructor.energy >= 30 && instructor.lessonsToday < 3;
}

export function instructorSlots(instructor) {
  if (!instructorAvailable(instructor)) return 0;
  return Math.min(3 - instructor.lessonsToday, Math.floor(instructor.energy / 30));
}

export const driverCapacity = (state) => state.instructors
  .reduce((sum, i) => sum + instructorSlots(i), 0);

export function vehicleAvailable(vehicle, cls) {
  return vehicle.condition >= 15 && vehicle.lessonsToday < 4 && (!cls || vehicle.cls === cls);
}

export function vehicleSlots(vehicle) {
  if (vehicle.condition < 15 || vehicle.lessonsToday >= 4) return 0;
  // Each lesson removes at least 6 condition, so a nearly dead car has fewer usable trips.
  const conditionTrips = Math.floor((vehicle.condition - 15) / 6) + 1;
  return Math.max(0, Math.min(4 - vehicle.lessonsToday, conditionTrips));
}

export const vehicleCapacity = (state) => state.vehicles
  .reduce((sum, v) => sum + vehicleSlots(v), 0);

export function studentAvailable(state, student) {
  return student.progress < 100 && state.students.some((s) => s.id === student.id);
}

export function paymentOdds(state, student) {
  const base = 0.62 + (student.wallet - 50) / 190 + state.rep / 650
    + (state.flags.sms ? 0.15 : 0)
    - (hasEffect(state, 'momo') ? 0.3 : 0);
  return clamp(base, 0.18, 0.98);
}

export function collectionOdds(state, student) {
  const base = 0.55 + state.rep / 550 + (student.satisfaction - 50) / 500
    + (state.flags.sms ? 0.15 : 0)
    - (hasEffect(state, 'momo') ? 0.22 : 0);
  return clamp(base, 0.2, 0.96);
}

export function targetStatus(state) {
  return {
    grads: { done: state.grads >= 12, value: `${state.grads}/12` },
    cash: { done: state.cash >= 800000, value: `${money(state.cash)}` },
    rep: { done: state.rep >= 55, value: `${Math.round(state.rep)}/55` },
    compliance: { done: state.compliance >= 70, value: `${Math.round(state.compliance)}/70` }
  };
}

export function prepaidValue(cls) {
  return cls === 'truck' ? 245000 : 112000;
}

/* ---------------- actions ---------------- */

export function teach(state, { studentId, instructorId, vehicleId }) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  if (state.ap <= 0) return { ok: false, error: 'No action points left. End the day to reset.' };

  const student = state.students.find((s) => s.id === studentId);
  const instructor = state.instructors.find((i) => i.id === instructorId);
  const vehicle = state.vehicles.find((v) => v.id === vehicleId);
  if (!student) return { ok: false, error: 'That student has already left the board.' };
  if (!instructor) return { ok: false, error: 'Pick an instructor.' };
  if (!vehicle) return { ok: false, error: 'Pick a vehicle.' };
  if (student.cls !== vehicle.cls) return { ok: false, error: 'Vehicle class does not match the student\'s licence.' };
  if (!instructorAvailable(instructor)) return { ok: false, error: `${instructor.name} is too tired to teach. Rest them for a day.` };
  if (!vehicleAvailable(vehicle, student.cls)) return { ok: false, error: 'That vehicle needs service or has hit its daily limit.' };

  state.ap -= 1;
  const rain = hasEffect(state, 'rain');
  const fee = Math.round((vehicle.fee * (rain ? 0.8 : 1)) / 500) * 500;
  const paid = student.prepaid || Math.random() < paymentOdds(state, student);

  let collected = 0;
  if (student.prepaid) {
    collected = 0;
  } else if (paid) {
    collected = fee;
    state.cash += fee;
    state.dayRev += fee;
    state.revenue += fee;
  } else {
    student.receivable += fee;
  }

  const gain = Math.max(25, 22 + instructor.skill * 2);
  student.progress = Math.min(100, student.progress + gain);
  student.lessons += 1;
  student.satisfaction = clamp(student.satisfaction + (instructor.skill - 3) * 3 + ri(-2, 3), 15, 100);
  vehicle.condition = clamp(vehicle.condition - (6 + ri(0, 2)), 0, 100);
  vehicle.lessonsToday += 1;
  instructor.energy = clamp(instructor.energy - 30, 0, 100);
  instructor.lessonsToday += 1;
  state.dayLessons += 1;
  state.lessons += 1;

  let graduated = false;
  let referral = null;

  if (student.progress >= 100) {
    graduated = true;
    state.students = state.students.filter((s) => s.id !== student.id);
    state.grads += 1;
    state.dayGrads += 1;
    state.rep = clamp(state.rep + 3, 0, 100);
    state.cash += 25000;
    state.dayRev += 25000;
    state.revenue += 25000;

    addLog(state, `${student.name} passed the final exam. +25,000 FCFA bonus, +3 rep.`, 'good', 'star');

    if (state.flags.referral && state.students.length < MAX_ROSTER) {
      referral = makeStudent(state);
      state.students.push(referral);
      state.rep = clamp(state.rep + 2, 0, 100);
      addLog(state, `${student.name} referred ${referral.name}. Warm lead enrolled.`, 'good', 'users');
    }
  }

  if (student.prepaid && !graduated) {
    addLog(state, `Lesson taught for prepaid student ${student.name} (${instructor.name}).`, 'info', 'wheel');
  } else if (graduated) {
    // graduation log already written
  } else if (paid) {
    addLog(state, `${instructor.name} taught ${student.name}. +${money(collected)} FCFA cleared.`, 'money', 'cash');
  } else {
    addLog(state, `${student.name}'s MoMo payment did not clear. ${money(fee)} FCFA added to receivables.`, 'bad', 'phone');
  }

  return {
    ok: true,
    graduated,
    paid: student.prepaid ? true : paid,
    prepaid: student.prepaid,
    collected,
    fee,
    studentName: student.name,
    instructorName: instructor.name,
    referral: referral ? referral.name : null
  };
}

export function collect(state, studentId) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  if (state.ap <= 0) return { ok: false, error: 'No action points left today.' };
  const student = state.students.find((s) => s.id === studentId);
  if (!student || student.receivable <= 0) return { ok: false, error: 'That student owes nothing.' };

  state.ap -= 1;
  const amount = student.receivable;
  const success = Math.random() < collectionOdds(state, student);

  if (success) {
    state.cash += amount;
    state.dayRev += amount;
    state.revenue += amount;
    student.receivable = 0;
    student.satisfaction = clamp(student.satisfaction + 2, 0, 100);
    addLog(state, `${student.name} paid ${money(amount)} FCFA after a MoMo reminder.`, 'money', 'phone');
    return { ok: true, success: true, amount, studentName: student.name };
  }

  student.satisfaction = clamp(student.satisfaction - 5, 0, 100);
  student.patience = Math.max(0, student.patience - 1);
  addLog(state, `${student.name} ignored the reminder. Payment still pending.`, 'bad', 'phone');
  return { ok: true, success: false, amount, studentName: student.name };
}

export function service(state, vehicleId) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  if (state.ap <= 0) return { ok: false, error: 'No action points left today.' };
  if (state.cash < SERVICE_COST) return { ok: false, error: `A service costs ${money(SERVICE_COST)} FCFA. You are short.` };
  const vehicle = state.vehicles.find((v) => v.id === vehicleId);
  if (!vehicle) return { ok: false, error: 'Vehicle not found.' };
  if (vehicle.condition >= 100) return { ok: false, error: 'That vehicle is already in perfect shape.' };

  state.ap -= 1;
  state.cash -= SERVICE_COST;
  state.daySpend += SERVICE_COST;
  state.spend += SERVICE_COST;
  vehicle.condition = clamp(vehicle.condition + 40, 0, 100);
  addLog(state, `${vehicle.name} serviced at the Makepe garage. +40 condition.`, 'good', 'wrench');
  return { ok: true, vehicleName: vehicle.name, condition: vehicle.condition };
}

export function marketing(state) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  if (state.ap <= 0) return { ok: false, error: 'No action points left today.' };
  if (state.cash < MARKETING_COST) return { ok: false, error: `An ad push costs ${money(MARKETING_COST)} FCFA.` };

  state.ap -= 1;
  state.cash -= MARKETING_COST;
  state.daySpend += MARKETING_COST;
  state.spend += MARKETING_COST;
  state.rep = clamp(state.rep + 1, 0, 100);
  addEffect(state, 'promo', 2, 'Ad push', 'good');
  addLog(state, 'Radio spot and Facebook ads booked. +2 leads expected tomorrow.', 'info', 'mega');
  return { ok: true };
}

export function complianceSweep(state) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  if (state.ap <= 0) return { ok: false, error: 'No action points left today.' };
  if (state.cash < COMPLIANCE_COST) return { ok: false, error: `A compliance sweep costs ${money(COMPLIANCE_COST)} FCFA.` };

  state.ap -= 1;
  state.cash -= COMPLIANCE_COST;
  state.daySpend += COMPLIANCE_COST;
  state.spend += COMPLIANCE_COST;
  state.compliance = clamp(state.compliance + 10, 0, 100);
  addLog(state, 'Consent forms, ROPA and vehicle papers audited. +10 compliance.', 'good', 'shield');
  return { ok: true, compliance: state.compliance };
}

export function buyVehicle(state, key) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  const spec = VEHICLE_CATALOG.find((v) => v.key === key);
  if (!spec) return { ok: false, error: 'Unknown vehicle.' };
  if (state.cash < spec.price) return { ok: false, error: 'Not enough cash for that vehicle.' };

  state.cash -= spec.price;
  state.spend += spec.price;
  state.daySpend += spec.price;
  const vehicle = makeVehicle(state, key);
  state.vehicles.push(vehicle);
  addLog(state, `Bought a ${spec.name} for ${money(spec.price)} FCFA.`, 'info', 'car');

  if (spec.cls === 'truck') {
    if (state.students.length < MAX_ROSTER) {
      const learner = makeStudent(state, { cls: 'truck' });
      state.students.push(learner);
      addLog(state, `C-licence demand unlocked. ${learner.name} enrolled for truck training.`, 'good', 'truck');
    }
    state.rep = clamp(state.rep + 2, 0, 100);
  }

  return { ok: true, vehicle: spec.name, price: spec.price };
}

export function hire(state, candidateId) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  const candidate = state.candidates.find((c) => c.id === candidateId);
  if (!candidate) return { ok: false, error: 'That candidate has moved on.' };
  if (state.cash < candidate.fee) return { ok: false, error: 'Not enough cash for the signing fee.' };

  state.cash -= candidate.fee;
  state.spend += candidate.fee;
  state.daySpend += candidate.fee;
  const instructor = {
    id: nextId(state, 'i'),
    name: candidate.name,
    skill: candidate.skill,
    salary: candidate.salary,
    fee: candidate.fee,
    energy: 100,
    lessonsToday: 0,
    accent: candidate.accent
  };
  state.instructors.push(instructor);
  state.candidates = state.candidates.filter((c) => c.id !== candidateId);
  addLog(state, `${candidate.name} joined the team. Skill ${candidate.skill}/5, ${money(candidate.salary)} FCFA/day.`, 'good', 'user');
  return { ok: true, name: candidate.name };
}

export function buyUpgrade(state, key) {
  if (state.ended) return { ok: false, error: 'The month is over.' };
  const upgrade = UPGRADES.find((u) => u.key === key);
  if (!upgrade) return { ok: false, error: 'Unknown upgrade.' };
  if (state.flags[key]) return { ok: false, error: 'Already installed.' };
  if (state.cash < upgrade.price) return { ok: false, error: 'Not enough cash for that upgrade.' };

  state.cash -= upgrade.price;
  state.spend += upgrade.price;
  state.daySpend += upgrade.price;
  state.flags[key] = true;
  if (key === 'analytics') state.ap += 1;
  addLog(state, `${upgrade.name} installed.`, 'good', 'spark');
  return { ok: true, upgrade };
}

export function addEffect(state, id, days, label, tone = 'bad') {
  const existing = state.effects.find((e) => e.id === id);
  if (existing) {
    existing.daysLeft = Math.max(existing.daysLeft, days);
    return;
  }
  state.effects.push({ id, daysLeft: days, label, tone });
}

/* ---------------- day resolution ---------------- */

function rollEvent(state, summary) {
  const pool = EVENT_LIBRARY.filter((e) => state.day >= 2);
  const total = pool.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * total;
  let chosen = pool[pool.length - 1];
  for (const event of pool) {
    roll -= event.weight;
    if (roll <= 0) { chosen = event; break; }
  }
  return applyEvent(state, chosen, summary);
}

function applyEvent(state, event, summary) {
  const out = { title: event.title, text: event.text, tone: event.tone, icon: event.icon };

  switch (event.id) {
    case 'rain':
      addEffect(state, 'rain', 1, 'Rain', 'bad');
      out.text = 'Standing water on the Bonabéri road. Lessons earn 20% less today.';
      break;
    case 'fuel':
      addEffect(state, 'fuel', 3, 'Fuel spike', 'bad');
      out.text = 'Pump prices climb. Every vehicle costs 4,000 FCFA more per day for three days.';
      break;
    case 'momo':
      addEffect(state, 'momo', 1, 'MoMo outage', 'bad');
      out.text = 'The mobile-money API is timing out. Payments are much less likely to clear today.';
      break;
    case 'inspection': {
      if (state.compliance >= 60) {
        state.rep = clamp(state.rep + 2, 0, 100);
        out.tone = 'good';
        out.text = 'Papers in order. The officer waves your cars through and recommends the school. +2 rep.';
      } else {
        const fine = state.flags.compliance ? 15000 : 30000;
        state.cash -= fine;
        state.daySpend += fine;
        state.spend += fine;
        state.rep = clamp(state.rep - 2, 0, 100);
        state.compliance = clamp(state.compliance - 4, 0, 100);
        out.text = `Expired paperwork. ${money(fine)} FCFA fine and a reputational hit.`;
      }
      break;
    }
    case 'viral': {
      state.rep = clamp(state.rep + 4, 0, 100);
      const added = addArrivals(state, 2, summary, 'viral');
      out.tone = 'good';
      out.text = `A TikTok of a perfect parallel park hits 40k views. ${added} new learners enrolled. +4 rep.`;
      break;
    }
    case 'sick': {
      const target = [...state.instructors].sort((a, b) => b.energy - a.energy)[0];
      if (target) {
        target.energy = 0;
        target.lessonsToday = 3;
        out.text = `${target.name} is down with malaria and cannot teach today.`;
      }
      break;
    }
    case 'breakdown': {
      const target = [...state.vehicles].sort((a, b) => a.condition - b.condition)[0];
      if (target) {
        target.condition = clamp(target.condition - 35, 0, 100);
        out.text = `${target.name} limps back to the yard with a clutch problem. −35 condition.`;
      }
      break;
    }
    case 'complaint': {
      const target = [...state.students].sort((a, b) => a.satisfaction - b.satisfaction)[0];
      if (target && target.satisfaction < 60) {
        state.rep = clamp(state.rep - 3, 0, 100);
        out.text = `${target.name}'s parent is furious about the wait. −3 rep.`;
      } else {
        state.rep = clamp(state.rep + 1, 0, 100);
        out.tone = 'good';
        out.text = 'A parent calls to say thank you. The wait was handled well. +1 rep.';
      }
      break;
    }
    case 'dpa': {
      if (state.flags.compliance && state.compliance >= 60) {
        state.rep = clamp(state.rep + 4, 0, 100);
        out.tone = 'good';
        out.text = 'Your ROPA, consent records and DPO appointment are spotless. The auditor recommends you. +4 rep.';
      } else {
        const fine = state.flags.compliance ? 20000 : 40000;
        state.cash -= fine;
        state.daySpend += fine;
        state.spend += fine;
        state.compliance = clamp(state.compliance - 3, 0, 100);
        state.rep = clamp(state.rep - 1, 0, 100);
        out.text = `The data-protection spot check finds gaps. ${money(fine)} FCFA fine.`;
      }
      break;
    }
    case 'competitor':
      addEffect(state, 'competitor', 2, 'Price war', 'bad');
      out.text = 'A slick new school undercuts your prices. Fewer walk-ins for two days.';
      break;
    case 'referral': {
      state.rep = clamp(state.rep + 1, 0, 100);
      const added = addArrivals(state, 2, summary, 'referral');
      out.tone = 'good';
      out.text = `Two former students send their cousins. ${added} warm leads enrolled.`;
      break;
    }
    case 'outage': {
      if (state.flags.offline) {
        state.rep = clamp(state.rep + 2, 0, 100);
        out.tone = 'good';
        out.text = 'ENEO cuts the grid, but the offline PWA keeps lessons and payments flowing. +2 rep.';
      } else {
        state.cash -= 12000;
        state.daySpend += 12000;
        state.spend += 12000;
        state.rep = clamp(state.rep - 1, 0, 100);
        out.text = 'Power cut. The generator eats 12,000 FCFA of diesel and the queue stalls.';
      }
      break;
    }
    case 'tax': {
      const fine = state.flags.compliance ? 12500 : 25000;
      state.cash -= fine;
      state.daySpend += fine;
      state.spend += fine;
      out.text = `The council demands its quarterly levy. ${money(fine)} FCFA, receipt or not.`;
      break;
    }
    case 'rush': {
      const added = addArrivals(state, 3, summary, 'rush');
      out.tone = 'good';
      out.text = `Exam season rush: ${added} learners want to start before the next licence exam.`;
      break;
    }
    default:
      break;
  }

  summary.event = out;
  addLog(state, out.text, out.tone === 'good' ? 'good' : out.tone === 'bad' ? 'bad' : 'info', out.icon);
  return out;
}

function addArrivals(state, count, summary, source = 'organic') {
  const room = MAX_ROSTER - state.students.length;
  const actual = Math.max(0, Math.min(count, room));
  for (let i = 0; i < actual; i += 1) {
    const student = makeStudent(state);
    state.students.push(student);
    summary.arrivals.push(student.name);
    if (student.prepaid) {
      summary.prepaidCash = (summary.prepaidCash || 0) + student.prepaidAmount;
      addLog(state, `${student.name} prepaid the full course: +${money(student.prepaidAmount)} FCFA.`, 'money', 'calendar');
    }
  }
  if (actual < count) {
    summary.missed = (summary.missed || 0) + (count - actual);
    addLog(state, `${count - actual} enquiries lost — the board is full.`, 'bad', 'users');
  }
  summary.sources.push(source);
  return actual;
}

export function advanceDay(state) {
  if (state.ended) return null;

  const summary = {
    day: state.day,
    revenue: state.dayRev,
    costs: state.daySpend,
    dailyCosts: 0,
    lessons: state.dayLessons,
    grads: state.dayGrads,
    arrivals: [],
    sources: [],
    churn: [],
    prepaidCash: 0,
    missed: 0,
    event: null,
    ended: null,
    cashAfter: 0,
    nextDay: state.day + 1
  };

  // 1. Pay the bills.
  let costs = RENT_PER_DAY;
  state.instructors.forEach((i) => { costs += i.salary; });
  state.vehicles.forEach((v) => { costs += v.upkeep + (hasEffect(state, 'fuel') ? 4000 : 0); });
  summary.dailyCosts = costs;
  state.cash -= costs;
  state.daySpend += costs;
  state.spend += costs;

  // The month closes after day 30's bills. There is no day 31 to prepare for,
  // so skip overnight decay, churn, events and arrivals that the player cannot answer.
  if (summary.day >= MAX_DAYS) {
    summary.cashAfter = state.cash;
    summary.nextDay = MAX_DAYS;
    state.history.push({
      day: summary.day,
      revenue: summary.revenue,
      costs: summary.costs + summary.dailyCosts,
      lessons: summary.lessons,
      grads: summary.grads,
      cash: state.cash
    });
    state.ended = state.cash < 0 ? 'bankrupt'
      : state.compliance <= 0 ? 'license'
        : state.rep <= 5 ? 'boycott' : 'complete';
    summary.ended = state.ended;
    addLog(state, 'The month is over. The ledger is closed.', 'info', 'calendar');
    return summary;
  }

  // 2. Decay, rest, churn.
  state.compliance = clamp(state.compliance - (state.flags.compliance ? 1 : 2), 0, 100);

  state.instructors.forEach((i) => {
    i.energy = clamp(i.energy + 45, 0, 100);
    i.lessonsToday = 0;
  });
  state.vehicles.forEach((v) => {
    v.condition = clamp(v.condition - 1, 0, 100);
    v.lessonsToday = 0;
  });

  state.students.forEach((s) => {
    s.patience = Math.max(0, s.patience - 1);
    s.satisfaction = clamp(s.satisfaction - 1, 0, 100);
  });

  const leaving = state.students.filter((s) => s.patience <= 0);
  if (leaving.length) {
    state.students = state.students.filter((s) => s.patience > 0);
    leaving.forEach((s) => {
      state.lost += 1;
      state.rep = clamp(state.rep - 4, 0, 100);
      summary.churn.push(s.name);
      addLog(state, `${s.name} gave up waiting and left. −4 rep.`, 'bad', 'x');
    });
  }

  // 3. Expire today's effects before tomorrow's event is drawn.
  state.effects.forEach((e) => { e.daysLeft -= 1; });
  state.effects = state.effects.filter((e) => e.daysLeft > 0);

  // 4. Random event for the new day.
  if (state.day >= 2 && Math.random() < 0.55) rollEvent(state, summary);

  // 5. New arrivals (promo/competitor effects apply).
  let demand = 1 + Math.floor(state.rep / 38);
  if (hasEffect(state, 'promo')) demand += 2;
  if (hasEffect(state, 'competitor')) demand -= 1;
  demand = clamp(demand, 0, 4);
  if (demand > 0) addArrivals(state, demand, summary, 'organic');

  // 6. Reset the day and roll forward.
  state.dayRev = 0;
  state.daySpend = 0;
  state.dayLessons = 0;
  state.dayGrads = 0;
  state.ap = maxAp(state);
  state.day = Math.min(state.day + 1, MAX_DAYS);
  state.candidates = [makeCandidate(state), makeCandidate(state), makeCandidate(state)];
  summary.cashAfter = state.cash;
  summary.nextDay = Math.min(summary.day + 1, MAX_DAYS);
  state.history.push({
    day: summary.day,
    revenue: summary.revenue,
    costs: summary.costs + summary.dailyCosts,
    lessons: summary.lessons,
    grads: summary.grads,
    cash: state.cash
  });

  // 7. Fail states.
  if (state.cash < 0) state.ended = 'bankrupt';
  else if (state.compliance <= 0) state.ended = 'license';
  else if (state.rep <= 5) state.ended = 'boycott';

  if (state.ended) {
    summary.ended = state.ended;
    addLog(state, 'The month is over. The ledger is closed.', 'info', 'calendar');
  }

  return summary;
}

/* ---------------- scoring ---------------- */

export function finalReport(state) {
  const targets = targetStatus(state);
  const passed = state.ended === 'complete' && Object.values(targets).every((t) => t.done);
  const score = Math.round(
    Math.max(0, state.cash)
    + state.grads * 60000
    + state.rep * 8000
    + state.compliance * 5000
    + state.lessons * 800
    - state.lost * 15000
  );

  let grade = 'D';
  if (passed) {
    grade = score >= 2800000 ? 'S' : score >= 2200000 ? 'A' : 'B';
  } else if (score >= 1500000) {
    grade = 'C';
  }
  if (state.ended === 'bankrupt' || state.ended === 'license' || state.ended === 'boycott') grade = 'D';

  return {
    score,
    grade,
    passed,
    targets,
    ended: state.ended,
    breakdown: [
      { label: 'Cash on hand', value: Math.max(0, state.cash) },
      { label: `${state.grads} graduates × 60,000`, value: state.grads * 60000 },
      { label: `${Math.round(state.rep)} reputation × 8,000`, value: Math.round(state.rep) * 8000 },
      { label: `${Math.round(state.compliance)} compliance × 5,000`, value: Math.round(state.compliance) * 5000 },
      { label: `${state.lessons} lessons × 800`, value: state.lessons * 800 },
      { label: `${state.lost} dropouts × −15,000`, value: -state.lost * 15000 }
    ]
  };
}

/* ---------------- persistence ---------------- */

export function saveGame(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 3) return null;
    if (!Array.isArray(parsed.students) || !Array.isArray(parsed.instructors) || !Array.isArray(parsed.vehicles)) return null;
    if (!Array.isArray(parsed.effects) || !Array.isArray(parsed.log) || !parsed.flags) return null;
    if (typeof parsed.cash !== 'number' || typeof parsed.day !== 'number') return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
}

export function hasSave() {
  return Boolean(loadGame());
}
