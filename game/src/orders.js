// The 36 harbour orders. Three are offered each turn, each with a TIDE cost, a printed effect and
// what the rival gains when you refuse it. You take one; the other two are refused, so the cost of
// a choice is always two visible gifts to Mara.

export const ORDERS = [
  { id: 'o1', name: 'Call the Gulls', cost: 1, effect: { kind: 'draw', n: 2 }, text: 'DRAW 2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o2', name: 'Haul the Rope', cost: 1, effect: { kind: 'boost', n: 3 }, text: '+3 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o3', name: 'Sound the Bell', cost: 2, effect: { kind: 'heal', n: 4 }, text: 'HEAL 4', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o4', name: 'Cut the Line', cost: 2, effect: { kind: 'shove', n: 2 }, text: 'RIVAL CARD -2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o5', name: 'Trim the Wick', cost: 1, effect: { kind: 'tide', n: 2 }, text: '+2 TIDE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o6', name: 'Slack Water', cost: 2, effect: { kind: 'freeze', n: 3 }, text: 'HER NEXT -3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o7', name: 'Bribe the Reeve', cost: 2, effect: { kind: 'baitflip' }, text: 'FLIP HER NEXT', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o8', name: 'Anchor Down', cost: 1, effect: { kind: 'anchor' }, text: 'NEXT CARD UNCOUNTERED', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o9', name: 'Short Rations', cost: 0, effect: { kind: 'draw', n: 1 }, text: 'DRAW 1', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o10', name: 'Spyglass', cost: 1, effect: { kind: 'draw', n: 1 }, text: 'DRAW 1', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o11', name: 'Lantern Oil', cost: 1, effect: { kind: 'boost', n: 2 }, text: '+2 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o12', name: 'Bar the Gate', cost: 2, effect: { kind: 'shove', n: 3 }, text: 'RIVAL CARD -3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o13', name: 'Run the Gut', cost: 3, effect: { kind: 'boost', n: 6 }, text: '+6 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o14', name: 'Mend the Net', cost: 2, effect: { kind: 'heal', n: 3 }, text: 'HEAL 3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o15', name: 'Count the Cargo', cost: 0, effect: { kind: 'tide', n: 1 }, text: '+1 TIDE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o16', name: 'Split the Tide', cost: 2, effect: { kind: 'boost', n: 2 }, text: '+2 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o17', name: 'Tide Watch', cost: 1, effect: { kind: 'freeze', n: 2 }, text: 'HER NEXT -2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o18', name: 'Old Chart', cost: 2, effect: { kind: 'draw', n: 3 }, text: 'DRAW 3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o19', name: 'Keel Haul', cost: 3, effect: { kind: 'shove', n: 4 }, text: 'RIVAL CARD -4', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o20', name: 'Pay the Ferryman', cost: 1, effect: { kind: 'heal', n: 2 }, text: 'HEAL 2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o21', name: 'Batten Down', cost: 2, effect: { kind: 'anchor' }, text: 'NEXT CARD UNCOUNTERED', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o22', name: 'Salt in the Wound', cost: 1, effect: { kind: 'shove', n: 1 }, text: 'RIVAL CARD -1', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o23', name: 'Signal Fire', cost: 2, effect: { kind: 'baitflip' }, text: 'FLIP HER NEXT', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o24', name: 'Dredge', cost: 1, effect: { kind: 'tide', n: 3 }, text: '+3 TIDE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o25', name: 'Harbour Dues', cost: 0, effect: { kind: 'freeze', n: 1 }, text: 'HER NEXT -1', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o26', name: 'Rope Bridge', cost: 2, effect: { kind: 'boost', n: 4 }, text: '+4 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o27', name: 'Lee Shore', cost: 1, effect: { kind: 'draw', n: 2 }, text: 'DRAW 2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o28', name: 'Weigh Anchor', cost: 2, effect: { kind: 'heal', n: 5 }, text: 'HEAL 5', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o29', name: 'Night Watch', cost: 1, effect: { kind: 'anchor' }, text: 'NEXT CARD UNCOUNTERED', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o30', name: 'Break Water', cost: 3, effect: { kind: 'shove', n: 3 }, text: 'RIVAL CARD -3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o31', name: 'Copper Coin', cost: 0, effect: { kind: 'draw', n: 1 }, text: 'DRAW 1', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o32', name: 'Grey Squall', cost: 2, effect: { kind: 'freeze', n: 4 }, text: 'HER NEXT -4', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o33', name: 'Full Tanks', cost: 1, effect: { kind: 'tide', n: 2 }, text: '+2 TIDE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o34', name: 'Safe Passage', cost: 2, effect: { kind: 'heal', n: 3 }, text: 'HEAL 3', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o35', name: 'Tide Ledger', cost: 1, effect: { kind: 'boost', n: 3 }, text: '+3 THIS LANE', refuse: { life: 1 }, refuseText: '+1 LIFE' },
  { id: 'o36', name: 'Last Cargo', cost: 3, effect: { kind: 'draw', n: 2 }, text: 'DRAW 2', refuse: { life: 1 }, refuseText: '+1 LIFE' },
];

export const ORDER_COUNT = ORDERS.length;
