Picture a Lagos tailor folding a school uniform. The child’s aunt is at the counter, but her mum is at work. A screenshot arrives for fifteen thousand naira. The amount is right. Has the tailor actually been paid?

A Lagos shopkeeper, Chineye Okoro, told Punch she handed over fifty-seven thousand naira’s worth of goods after a credit alert appeared on her own phone. Her bank found no deposit. She said it was almost her whole profit for the week.

That’s why Kuda tells sellers to check their own balance, not the customer’s phone. Digital dollars don’t change that. Mum can have enough for the uniform but no second token for network fees. And if someone’s swapped the shop’s QR code, a successful transfer can pay the wrong person.

That’s why we built Kova around the bill. The tailor at Loom and Hem enters the naira price once. Mum opens a WhatsApp link to the same bill her sister could scan at the counter. She checks the verified shop and the total in test dollars, then signs with her wallet. A funded relayer pays for gas.

Look at the tailor’s screen now. Bill paid. The uniform can go home.

That message comes from the sale, not the parent’s phone. We deployed two Solidity contracts on QDay’s Aevum testnet. One checks the shop’s payout wallet; the other settles the bill and records what the shop kept. We filmed this payment on a local chain.

Our Next.js service signs a receipt from that record. Change the amount on a copy and the signature fails. At closing time the tailor still has the original, not a screenshot buried in the family chat.
