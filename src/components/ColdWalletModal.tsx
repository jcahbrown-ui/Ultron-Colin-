import React, { useState } from 'react';
import { Lock, Unlock, Wallet, ArrowDownRight, ArrowUpRight, ShieldCheck, X, Landmark, Send } from 'lucide-react';
import { ColdWalletState, ColdWalletTransaction } from '../types/os';

interface ColdWalletModalProps {
  wallet: ColdWalletState;
  onUpdateWallet: (patch: Partial<ColdWalletState>) => void;
  onAddTransaction: (tx: ColdWalletTransaction) => void;
  onClose: () => void;
}

export const ColdWalletModal: React.FC<ColdWalletModalProps> = ({
  wallet,
  onUpdateWallet,
  onAddTransaction,
  onClose,
}) => {
  const [passwordInput, setPasswordInput] = useState('');
  const [depositAmount, setDepositAmount] = useState('100');
  const [withdrawAmount, setWithdrawAmount] = useState('50');
  const [bankAccount, setBankAccount] = useState('US44-ULTRON-BANK-991204');
  const [bankCipherPin, setBankCipherPin] = useState('');
  const [department, setDepartment] = useState('Factory 1');
  const [reason, setReason] = useState('Worker compute stipend');
  const [feedback, setFeedback] = useState('');

  const handleEncryptToggle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) {
      setFeedback('Please enter a cipher password.');
      return;
    }
    if (!wallet.encrypted) {
      onUpdateWallet({ encrypted: true, passwordHash: passwordInput.trim() });
      setFeedback('Ultron Cold Wallet successfully encrypted and secured with cipher.');
    } else {
      if (passwordInput.trim() === wallet.passwordHash) {
        onUpdateWallet({ encrypted: false });
        setFeedback('Wallet unsealed.');
      } else {
        setFeedback('Incorrect cipher password.');
      }
    }
    setPasswordInput('');
  };

  const handleFreeDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback('Enter a valid deposit amount.');
      return;
    }

    const tx: ColdWalletTransaction = {
      id: `tx-${Date.now()}`,
      type: 'deposit',
      amount: amt,
      department: 'Operator Deposit',
      reason: 'Freely deposited by operator before Ultron autonomous handoff',
      status: 'released',
      timestamp: new Date().toTimeString().slice(0, 8),
    };

    onAddTransaction(tx);
    onUpdateWallet({
      balanceUsd: wallet.balanceUsd + amt,
      transactions: [tx, ...wallet.transactions],
    });
    setFeedback(`Successfully deposited $${amt.toFixed(2)} into Ultron Cold Wallet.`);
    setDepositAmount('100');
  };

  const handleBankWithdrawal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) {
      setFeedback('Enter a valid withdrawal amount.');
      return;
    }
    if (amt > wallet.balanceUsd) {
      setFeedback('Insufficient cold wallet balance for bank transfer.');
      return;
    }
    if (!wallet.encrypted || bankCipherPin.trim() !== wallet.passwordHash) {
      setFeedback('Incorrect master cipher password for bank withdrawal authorization.');
      return;
    }
    if (!bankAccount.trim()) {
      setFeedback('Please specify a destination bank account / IBAN.');
      return;
    }

    const tx: ColdWalletTransaction = {
      id: `tx-${Date.now()}`,
      type: 'withdrawal',
      amount: amt,
      department: `Bank Account: ${bankAccount.trim()}`,
      reason: 'Operator bank account withdrawal authorized via cipher password',
      status: 'released',
      timestamp: new Date().toTimeString().slice(0, 8),
    };

    onAddTransaction(tx);
    onUpdateWallet({
      balanceUsd: wallet.balanceUsd - amt,
      transactions: [tx, ...wallet.transactions],
    });
    setFeedback(`Successfully transferred $${amt.toFixed(2)} to bank account ${bankAccount.trim()}.`);
    setWithdrawAmount('50');
    setBankCipherPin('');
  };

  const handleRequestDepartmentWithdrawal = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmount);
    if (isNaN(amt) || amt <= 0) return;
    if (amt > wallet.balanceUsd) {
      setFeedback('Insufficient balance.');
      return;
    }

    const tx: ColdWalletTransaction = {
      id: `tx-${Date.now()}`,
      type: 'withdrawal',
      amount: amt,
      department,
      reason: reason.trim() || 'Department requisition',
      status: 'approved_by_ultron',
      timestamp: new Date().toTimeString().slice(0, 8),
    };

    onAddTransaction(tx);
    onUpdateWallet({
      balanceUsd: wallet.balanceUsd - amt,
      transactions: [tx, ...wallet.transactions],
    });
    setFeedback(`Ultron & Sentinel Compliance approved department release of $${amt.toFixed(2)} to ${department}.`);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
      <div className="w-full max-w-3xl border border-[#22FF7A] bg-[#06120A] p-5 space-y-4 shadow-[0_0_40px_rgba(34,255,122,0.25)] max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#164429] pb-3">
          <div className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#22FF7A]" />
            <div>
              <div className="text-[10px] font-mono-tabular text-[#6FA883]">
                ULTRON HARDWARE SECURITY · COLD WALLET &amp; BANK VAULT
              </div>
              <h2 className="font-display text-lg font-bold text-[#D8FBE4]">
                ENCRYPTED RESERVE &amp; BANK WITHDRAWAL GATEWAY
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 border border-[#164429] text-[#6FA883] hover:text-[#22FF7A] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wallet Status Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="border border-[#123721] bg-[#040B06] p-3">
            <div className="text-[10px] font-mono-tabular text-[#6FA883]">VAULT BALANCE</div>
            <div className="font-display text-xl font-bold text-[#22FF7A] mt-0.5">
              ${wallet.balanceUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
          </div>
          <div className="border border-[#123721] bg-[#040B06] p-3">
            <div className="text-[10px] font-mono-tabular text-[#6FA883]">SECURITY STATUS</div>
            <div className="flex items-center gap-1.5 text-xs font-mono-tabular font-bold mt-1 text-[#D8FBE4]">
              {wallet.encrypted ? (
                <>
                  <Lock className="w-3.5 h-3.5 text-[#22FF7A]" />
                  <span className="text-[#22FF7A]">CIPHER ENCRYPTED</span>
                </>
              ) : (
                <>
                  <Unlock className="w-3.5 h-3.5 text-[#F59E0B]" />
                  <span className="text-[#F59E0B]">UNSEALED / READY FOR CIPHER</span>
                </>
              )}
            </div>
          </div>
          <div className="border border-[#123721] bg-[#040B06] p-3">
            <div className="text-[10px] font-mono-tabular text-[#6FA883]">COMPLIANCE GUARDIAN</div>
            <div className="flex items-center gap-1 text-[11px] font-mono-tabular text-[#38BDF8] mt-1">
              <ShieldCheck className="w-3.5 h-3.5 text-[#38BDF8]" />
              <span>SENTINEL ACTIVE</span>
            </div>
          </div>
        </div>

        {feedback && (
          <div className="border border-[#22FF7A]/40 bg-[#22FF7A]/10 p-2 text-xs font-mono-tabular text-[#22FF7A]">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Cipher Encryption & Free Deposit */}
          <div className="space-y-4">
            <form onSubmit={handleEncryptToggle} className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2.5">
              <div className="text-xs font-mono-tabular font-bold text-[#D8FBE4]">
                {wallet.encrypted ? 'UPDATE OR UNSEAL MASTER CIPHER' : 'SET MASTER CIPHER PASSWORD'}
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Master cipher password..."
                  className="flex-1 bg-[#06140B] border border-[#164429] px-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] placeholder-[#4B7A5C] focus:outline-none focus:border-[#22FF7A]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 text-xs font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/15 text-[#22FF7A] hover:bg-[#22FF7A]/25 cursor-pointer whitespace-nowrap"
                >
                  {wallet.encrypted ? 'UNSEAL' : 'ENCRYPT'}
                </button>
              </div>
            </form>

            <form onSubmit={handleFreeDeposit} className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2.5">
              <div className="text-xs font-mono-tabular font-bold text-[#D8FBE4]">
                FREELY DEPOSIT FUNDS (BEFORE ULTRON AUTONOMOUS HANDOFF)
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  step="0.01"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="Deposit USD..."
                  className="flex-1 bg-[#06140B] border border-[#164429] px-3 py-2 text-xs font-mono-tabular text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
                <button
                  type="submit"
                  className="px-3 py-2 text-xs font-mono-tabular font-semibold border border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] hover:bg-[#38BDF8]/25 cursor-pointer whitespace-nowrap"
                >
                  DEPOSIT FUNDS
                </button>
              </div>
            </form>
          </div>

          {/* 2. Bank Account Withdrawal (Password Protected) */}
          <div className="space-y-4">
            <form onSubmit={handleBankWithdrawal} className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-mono-tabular font-bold text-[#D8FBE4]">
                <Landmark className="w-4 h-4 text-[#22FF7A]" />
                <span>WITHDRAW TO BANK ACCOUNT OF CHOICE</span>
              </div>
              <div className="space-y-2 text-xs font-mono-tabular">
                <input
                  type="text"
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  placeholder="Bank Account Number / IBAN..."
                  className="w-full bg-[#06140B] border border-[#164429] px-3 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="Amount ($)"
                    className="w-28 bg-[#06140B] border border-[#164429] px-3 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                  />
                  <input
                    type="password"
                    value={bankCipherPin}
                    onChange={(e) => setBankCipherPin(e.target.value)}
                    placeholder="Enter cipher password..."
                    className="flex-1 bg-[#06140B] border border-[#164429] px-3 py-2 text-[#D8FBE4] focus:outline-none focus:border-[#22FF7A]"
                  />
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={!wallet.encrypted}
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-mono-tabular font-semibold border border-[#22FF7A] bg-[#22FF7A]/20 text-[#22FF7A] hover:bg-[#22FF7A]/30 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>TRANSFER TO BANK</span>
                </button>
              </div>
            </form>
          </div>
        </div>

        {/* Transaction Ledger */}
        <div className="border border-[#164429] bg-[#040B06] p-3.5 space-y-2">
          <div className="text-[10px] font-mono-tabular text-[#6FA883]">COLD WALLET TRANSACTION LEDGER</div>
          <div className="max-h-36 overflow-y-auto space-y-1.5 font-mono-tabular text-xs">
            {wallet.transactions.map((tx) => (
              <div key={tx.id} className="border border-[#123721] bg-[#030805] p-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {tx.type === 'revenue_ingress' || tx.type === 'deposit' ? (
                    <ArrowDownRight className="w-4 h-4 text-[#22FF7A]" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-[#F43F5E]" />
                  )}
                  <div>
                    <div className="text-[#D8FBE4] font-bold">{tx.reason}</div>
                    <div className="text-[10px] text-[#6FA883]">{tx.department} · {tx.timestamp}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className={tx.type === 'revenue_ingress' || tx.type === 'deposit' ? 'text-[#22FF7A] font-bold' : 'text-[#F43F5E] font-bold'}>
                    {tx.type === 'revenue_ingress' || tx.type === 'deposit' ? '+' : '-'}${tx.amount.toFixed(2)}
                  </div>
                  <div className="text-[9.5px] text-[#34D399] uppercase">{tx.status.replace('_', ' ')}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
