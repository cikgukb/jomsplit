export function normalizeItemForMode(item, nextMode) {
  if (nextMode !== 'individual' || item.shares.length <= 1) {
    return { ...item, mode: nextMode };
  }

  return { ...item, mode: nextMode, shares: [item.shares[0]] };
}

export function toggleItemShare(item, participantId) {
  const hasShare = item.shares.includes(participantId);

  if (item.mode === 'individual') {
    return {
      ...item,
      shares: hasShare && item.shares.length === 1 ? [] : [participantId],
    };
  }

  return {
    ...item,
    shares: hasShare ? item.shares.filter((id) => id !== participantId) : [...item.shares, participantId],
  };
}
