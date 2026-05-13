export function cents(value) {
  return Math.round(Number(value || 0) * 100);
}

export function ringgit(value) {
  return `RM${(value / 100).toFixed(2)}`;
}

export function allocateProportionally(totalCents, baseByParticipant) {
  const entries = Object.entries(baseByParticipant);
  const baseTotal = entries.reduce((sum, [, amount]) => sum + amount, 0);
  const allocation = Object.fromEntries(entries.map(([id]) => [id, 0]));

  if (!totalCents || !baseTotal || entries.length === 0) return allocation;

  let assigned = 0;
  const fractions = entries.map(([id, amount]) => {
    const exact = (amount / baseTotal) * totalCents;
    const floored = Math.floor(exact);
    allocation[id] = floored;
    assigned += floored;
    return { id, fraction: exact - floored };
  });

  fractions
    .sort((a, b) => b.fraction - a.fraction || a.id.localeCompare(b.id))
    .slice(0, totalCents - assigned)
    .forEach(({ id }) => {
      allocation[id] += 1;
    });

  return allocation;
}

export function calculateSettlements({ participants, items, taxAmount, serviceAmount, roundingAmount, paymentStates }) {
  const subtotalByParticipant = Object.fromEntries(participants.map((person) => [person.id, 0]));
  const incompleteItems = [];

  items.forEach((item) => {
    const amount = cents(item.amount);
    const shares = item.shares.length ? item.shares : [];

    if (amount <= 0 || shares.length === 0) {
      incompleteItems.push(item.id);
      return;
    }

    const base = Math.floor(amount / shares.length);
    let remainder = amount - base * shares.length;

    shares.forEach((participantId) => {
      subtotalByParticipant[participantId] += base + (remainder > 0 ? 1 : 0);
      remainder -= 1;
    });
  });

  const taxByParticipant = allocateProportionally(cents(taxAmount), subtotalByParticipant);
  const serviceByParticipant = allocateProportionally(cents(serviceAmount), subtotalByParticipant);
  const preRounding = Object.fromEntries(
    participants.map((person) => [
      person.id,
      subtotalByParticipant[person.id] + taxByParticipant[person.id] + serviceByParticipant[person.id],
    ]),
  );
  const roundingByParticipant = allocateProportionally(cents(roundingAmount), preRounding);

  return participants.map((person) => {
    const total =
      subtotalByParticipant[person.id] +
      taxByParticipant[person.id] +
      serviceByParticipant[person.id] +
      roundingByParticipant[person.id];

    return {
      participantId: person.id,
      name: person.name,
      subtotal: subtotalByParticipant[person.id],
      tax: taxByParticipant[person.id],
      service: serviceByParticipant[person.id],
      rounding: roundingByParticipant[person.id],
      total,
      status: paymentStates[person.id] || 'ready',
    };
  });
}
