import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  ArrowLeftRight,
  Check,
  CircleAlert,
  Clock3,
  CreditCard,
  Link,
  Lock,
  Plus,
  ReceiptText,
  RefreshCcw,
  ShieldCheck,
  UserRound,
  WalletCards,
} from 'lucide-react';
import { normalizeItemForMode, toggleItemShare } from './domain/itemShares';
import { normalizeNumberInput } from './domain/numberInput';
import { calculateSettlements, cents, ringgit } from './domain/splitCalculator';
import './styles.css';

const initialParticipants = [
  { id: 'p1', name: 'Amir', role: 'Organizer' },
  { id: 'p2', name: 'Aina', role: 'Friend' },
  { id: 'p3', name: 'Farid', role: 'Friend' },
  { id: 'p4', name: 'Mei', role: 'Friend' },
];

const initialItems = [
  { id: 'i1', label: 'Nasi kerabu', amount: 16.9, mode: 'individual', shares: ['p1'] },
  { id: 'i2', label: 'Chicken chop', amount: 23.5, mode: 'individual', shares: ['p2'] },
  { id: 'i3', label: 'Tomyam seafood', amount: 38, mode: 'shared', shares: ['p1', 'p2', 'p3', 'p4'] },
  { id: 'i4', label: 'Air balang', amount: 12, mode: 'shared', shares: ['p1', 'p2', 'p3', 'p4'] },
];

const paymentStatusCopy = {
  ready: 'Ready',
  payment_pending: 'Pending',
  payment_checking: 'Checking',
  paid: 'Paid',
  failed: 'Failed',
  manual_paid: 'Manual paid',
};

function App() {
  const [participants, setParticipants] = useState(initialParticipants);
  const [items, setItems] = useState(initialItems);
  const [taxAmount, setTaxAmount] = useState(6.2);
  const [serviceAmount, setServiceAmount] = useState(8.9);
  const [roundingAmount, setRoundingAmount] = useState(0);
  const [activeParticipant, setActiveParticipant] = useState('p2');
  const [billStatus, setBillStatus] = useState('open');
  const [paymentStates, setPaymentStates] = useState({ p1: 'payment_pending', p2: 'ready' });
  const [auditEvents, setAuditEvents] = useState([
    'Session opened by Amir',
    'Shared link copied for friends',
    'Tomyam seafood marked shared',
  ]);

  const settlements = useMemo(
    () => calculateSettlements({ participants, items, taxAmount, serviceAmount, roundingAmount, paymentStates }),
    [participants, items, taxAmount, serviceAmount, roundingAmount, paymentStates],
  );

  const activeSettlement = settlements.find((settlement) => settlement.participantId === activeParticipant);
  const grandTotal = settlements.reduce((sum, settlement) => sum + settlement.total, 0);
  const paidTotal = settlements
    .filter((settlement) => ['paid', 'manual_paid'].includes(settlement.status))
    .reduce((sum, settlement) => sum + settlement.total, 0);
  const progress = grandTotal ? Math.round((paidTotal / grandTotal) * 100) : 0;
  const incompleteItems = items.filter((item) => item.shares.length === 0 || cents(item.amount) <= 0);

  function appendAudit(event) {
    setAuditEvents((current) => [event, ...current].slice(0, 6));
  }

  function addItem() {
    const id = `i${Date.now()}`;
    setItems((current) => [
      ...current,
      { id, label: 'New item', amount: 0, mode: 'individual', shares: [activeParticipant] },
    ]);
    appendAudit('New receipt item added');
  }

  function updateItem(id, patch) {
    if (billStatus === 'locked') return;
    setItems((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const nextItem = { ...item, ...patch };
        return patch.mode ? normalizeItemForMode(nextItem, patch.mode) : nextItem;
      }),
    );
  }

  function toggleShare(itemId, participantId) {
    if (billStatus === 'locked') return;
    setItems((current) =>
      current.map((item) => {
        if (item.id !== itemId) return item;
        return toggleItemShare(item, participantId);
      }),
    );
    appendAudit('Friend claim updated');
  }

  function addParticipant() {
    if (billStatus === 'locked') return;
    const id = `p${Date.now()}`;
    const nextNumber = participants.length + 1;
    setParticipants((current) => [...current, { id, name: `Friend ${nextNumber}`, role: 'Friend' }]);
    appendAudit(`Friend ${nextNumber} added`);
  }

  function lockBill() {
    if (incompleteItems.length > 0) {
      appendAudit('Lock blocked because split data is incomplete');
      return;
    }
    setBillStatus('locked');
    setPaymentStates((current) => {
      const next = { ...current };
      participants.forEach((person) => {
        if (!next[person.id]) next[person.id] = 'payment_pending';
      });
      return next;
    });
    appendAudit('Bill locked and settlements generated');
  }

  function startPayment(participantId) {
    if (billStatus !== 'locked') {
      appendAudit('Payment blocked until bill is locked');
      return;
    }
    if (['payment_checking', 'paid', 'manual_paid'].includes(paymentStates[participantId])) {
      appendAudit('Payment attempt ignored because status is not retryable');
      return;
    }
    setPaymentStates((current) => ({ ...current, [participantId]: 'payment_checking' }));
    appendAudit(`${participantName(participantId)} started mock FPX payment`);
  }

  function completePayment(participantId) {
    if (paymentStates[participantId] !== 'payment_checking') {
      appendAudit('Mock callback ignored because payment is not checking');
      return;
    }
    setPaymentStates((current) => ({ ...current, [participantId]: 'paid' }));
    appendAudit(`Mock callback marked ${participantName(participantId)} as paid`);
  }

  function failPayment(participantId) {
    if (paymentStates[participantId] !== 'payment_checking') {
      appendAudit('Mock failure ignored because payment is not checking');
      return;
    }
    setPaymentStates((current) => ({ ...current, [participantId]: 'failed' }));
    appendAudit(`Mock payment failed for ${participantName(participantId)}`);
  }

  function manualPaid(participantId) {
    if (billStatus !== 'locked') {
      appendAudit('Manual paid blocked until bill is locked');
      return;
    }
    setPaymentStates((current) => ({ ...current, [participantId]: 'manual_paid' }));
    appendAudit(`Organizer manually marked ${participantName(participantId)} paid`);
  }

  function participantName(id) {
    return participants.find((person) => person.id === id)?.name || 'Friend';
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark"><ArrowLeftRight size={18} /></span>
          <span>JomSplit</span>
        </div>
        <div className="topbar-actions">
          <span className={`status-pill ${billStatus}`}>
            {billStatus === 'locked' ? <Lock size={14} /> : <ReceiptText size={14} />}
            {billStatus === 'locked' ? 'Locked' : 'Open'}
          </span>
          <button className="icon-button" type="button" aria-label="Copy share link" onClick={() => appendAudit('Share link copied')}>
            <Link size={17} />
          </button>
        </div>
      </header>

      <section className="summary-strip">
        <div>
          <p className="label">Dinner at Jalan Besar</p>
          <h1>{ringgit(grandTotal)}</h1>
          <p className="muted">{participants.length} friends - {items.length} items - MYR only</p>
        </div>
        <div className="progress-card">
          <span>{progress}% settled</span>
          <div className="progress-track">
            <div style={{ width: `${progress}%` }} />
          </div>
          <p>{ringgit(paidTotal)} received</p>
        </div>
      </section>

      <section className="workspace">
        <OrganizerPanel
          participants={participants}
          items={items}
          taxAmount={taxAmount}
          serviceAmount={serviceAmount}
          roundingAmount={roundingAmount}
          billStatus={billStatus}
          incompleteItems={incompleteItems}
          setTaxAmount={setTaxAmount}
          setServiceAmount={setServiceAmount}
          setRoundingAmount={setRoundingAmount}
          addParticipant={addParticipant}
          addItem={addItem}
          updateItem={updateItem}
          toggleShare={toggleShare}
          lockBill={lockBill}
        />

        <FriendPanel
          participants={participants}
          items={items}
          activeParticipant={activeParticipant}
          setActiveParticipant={setActiveParticipant}
          toggleShare={toggleShare}
          settlement={activeSettlement}
          billStatus={billStatus}
          paymentStatus={activeSettlement?.status || 'ready'}
          startPayment={startPayment}
          completePayment={completePayment}
          failPayment={failPayment}
        />

        <DashboardPanel
          settlements={settlements}
          auditEvents={auditEvents}
          billStatus={billStatus}
          manualPaid={manualPaid}
        />
      </section>
    </main>
  );
}

function OrganizerPanel({
  participants,
  items,
  taxAmount,
  serviceAmount,
  roundingAmount,
  billStatus,
  incompleteItems,
  setTaxAmount,
  setServiceAmount,
  setRoundingAmount,
  addParticipant,
  addItem,
  updateItem,
  toggleShare,
  lockBill,
}) {
  const locked = billStatus === 'locked';
  return (
    <section className="panel organizer">
      <PanelHeader icon={<ReceiptText size={18} />} title="Organizer" subtitle="Enter receipt, assign shares, lock the bill." />

      <div className="participant-row">
        {participants.map((person) => (
          <span key={person.id} className="avatar-chip">
            <UserRound size={14} />
            {person.name}
          </span>
        ))}
        <button className="small-button" type="button" onClick={addParticipant} disabled={locked}>
          <Plus size={14} /> Friend
        </button>
      </div>

      <div className="receipt-list">
        {items.map((item) => (
          <div className={`receipt-row ${item.shares.length === 0 ? 'needs-attention' : ''}`} key={item.id}>
            <div className="item-fields">
              <input
                aria-label="Item label"
                value={item.label}
                disabled={locked}
                onChange={(event) => updateItem(item.id, { label: event.target.value })}
              />
              <input
                aria-label="Item amount"
                className="amount-input"
                type="number"
                min="0"
                step="0.05"
                value={item.amount}
                disabled={locked}
                onChange={(event) => updateItem(item.id, { amount: event.target.value })}
              />
              <select
                aria-label="Split mode"
                value={item.mode}
                disabled={locked}
                onChange={(event) => updateItem(item.id, { mode: event.target.value })}
              >
                <option value="individual">Individual</option>
                <option value="shared">Shared</option>
              </select>
            </div>
            <div className="share-grid">
              {participants.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  className={item.shares.includes(person.id) ? 'share selected' : 'share'}
                  disabled={locked}
                  onClick={() => toggleShare(item.id, person.id)}
                >
                  {person.name}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <button className="secondary-button full" type="button" onClick={addItem} disabled={locked}>
        <Plus size={16} /> Add receipt item
      </button>

      <div className="charges">
        <NumberField label="Tax" value={taxAmount} setValue={setTaxAmount} disabled={locked} />
        <NumberField label="Service" value={serviceAmount} setValue={setServiceAmount} disabled={locked} />
        <NumberField label="Rounding" value={roundingAmount} setValue={setRoundingAmount} min={-10} disabled={locked} />
      </div>

      {incompleteItems.length > 0 && (
        <div className="warning">
          <CircleAlert size={17} />
          {incompleteItems.length} item needs amount or assignee before lock.
        </div>
      )}

      <button className="primary-button full" type="button" onClick={lockBill} disabled={locked}>
        <Lock size={16} /> {locked ? 'Bill locked' : 'Lock bill and generate settlements'}
      </button>
    </section>
  );
}

function FriendPanel({
  participants,
  items,
  activeParticipant,
  setActiveParticipant,
  toggleShare,
  settlement,
  billStatus,
  paymentStatus,
  startPayment,
  completePayment,
  failPayment,
}) {
  const claimedItems = items.filter((item) => item.shares.includes(activeParticipant));
  return (
    <section className="panel friend">
      <PanelHeader icon={<WalletCards size={18} />} title="Friend view" subtitle="Claim items, review total, mock pay." />

      <div className="segmented">
        {participants.map((person) => (
          <button
            key={person.id}
            type="button"
            className={activeParticipant === person.id ? 'active' : ''}
            onClick={() => setActiveParticipant(person.id)}
          >
            {person.name}
          </button>
        ))}
      </div>

      <div className="claim-list">
        {items.map((item) => {
          const selected = item.shares.includes(activeParticipant);
          return (
            <button
              key={item.id}
              type="button"
              className={selected ? 'claim selected' : 'claim'}
              disabled={billStatus === 'locked'}
              onClick={() => toggleShare(item.id, activeParticipant)}
            >
              <span>
                <strong>{item.label}</strong>
                <small>{item.mode === 'shared' ? `${item.shares.length || 1} people sharing` : 'Individual item'}</small>
              </span>
              <span>{ringgit(cents(item.amount))}</span>
            </button>
          );
        })}
      </div>

      <div className="settlement-card">
        <p className="label">Your payable amount</p>
        <h2>{ringgit(settlement?.total || 0)}</h2>
        <div className="breakdown">
          <span>Items <b>{ringgit(settlement?.subtotal || 0)}</b></span>
          <span>Tax <b>{ringgit(settlement?.tax || 0)}</b></span>
          <span>Service <b>{ringgit(settlement?.service || 0)}</b></span>
          <span>Rounding <b>{ringgit(settlement?.rounding || 0)}</b></span>
        </div>
      </div>

      <div className="friend-actions">
        <button
          className="primary-button"
          type="button"
          disabled={
            billStatus !== 'locked' ||
            !settlement ||
            settlement.total <= 0 ||
            ['payment_checking', 'paid', 'manual_paid'].includes(settlement.status)
          }
          onClick={() => startPayment(activeParticipant)}
        >
          <CreditCard size={16} /> Mock FPX
        </button>
        <button className="secondary-button" type="button" disabled={paymentStatus !== 'payment_checking'} onClick={() => completePayment(activeParticipant)}>
          <Check size={16} /> Callback success
        </button>
        <button className="ghost-button" type="button" disabled={paymentStatus !== 'payment_checking'} onClick={() => failPayment(activeParticipant)}>
          <RefreshCcw size={16} /> Fail
        </button>
      </div>

      <p className="mini-note">{claimedItems.length} claimed item groups - status: {paymentStatusCopy[settlement?.status] || 'Ready'}</p>
    </section>
  );
}

function DashboardPanel({ settlements, auditEvents, billStatus, manualPaid }) {
  return (
    <section className="panel dashboard">
      <PanelHeader icon={<ShieldCheck size={18} />} title="Settlement dashboard" subtitle="Payment provenance stays visible." />

      <div className="settlement-list">
        {settlements.map((settlement) => (
          <div className="settlement-row" key={settlement.participantId}>
            <div>
              <strong>{settlement.name}</strong>
              <small>{ringgit(settlement.total)}</small>
            </div>
            <div className="status-actions">
              <span className={`payment-badge ${settlement.status}`}>{paymentStatusCopy[settlement.status]}</span>
              {!['paid', 'manual_paid'].includes(settlement.status) && (
                <button
                  type="button"
                  className="tiny-button"
                  disabled={billStatus !== 'locked'}
                  onClick={() => manualPaid(settlement.participantId)}
                >
                  Manual
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="audit-box">
        <div className="audit-title">
          <Clock3 size={15} />
          Audit trail
        </div>
        {auditEvents.map((event, index) => (
          <p key={`${event}-${index}`}>{event}</p>
        ))}
      </div>
    </section>
  );
}

function PanelHeader({ icon, title, subtitle }) {
  return (
    <div className="panel-header">
      <span>{icon}</span>
      <div>
        <h2>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function NumberField({ label, value, setValue, min = 0, disabled }) {
  return (
    <label>
      <span>{label}</span>
      <input
        type="number"
        step="0.05"
        min={min}
        value={value}
        disabled={disabled}
        onChange={(event) => setValue(normalizeNumberInput(event.target.value, min))}
      />
    </label>
  );
}

createRoot(document.getElementById('root')).render(<App />);
