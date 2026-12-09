/**
 * Funny political one-liners for the heroes, on top of the battle cries and barks in story.js.
 * Voice file of line i (from 1): hx_<kind>_<hero>_<i>.mp3. Perk lines are keyed by perk id: hx_perk_<perk>_<hero>_1.mp3.
 * A changed text needs its mp3 generated again.
 */
export const HERO_LINES = {
  marx: {
    perk_heavy_anvil: ["A heavier hammer! Finally, the means of destruction!"],
    perk_overclock_sickle: ["Faster production, same wages? No, no. Faster production, zero bosses!"],
    perk_magnet_collective: ["Everything flows to the collective! I call it trickle-up economics."],
    perk_autotarget_optics: ["These bullets have class consciousness. They know exactly who the enemy is."],
    perk_vanguard_armor: ["An extra life! Filed, stamped, and approved by the German authorities."],
    perk_aegis_surge: ["Six seconds invincible! That is longer than most economic booms!"],
    transform: [
      "I have nothing to lose but my landing gear!",
      "All that is solid melts into robot!",
      "Quantity becomes quality! Big, stompy quality!",
      "The spectre has arms now. Big ones!",
    ],
    plane: [
      "My beard is aerodynamic. Science!",
      "Workers of the world, fasten your seatbelts!",
      "Upward mobility! The only kind I ever got!",
      "Wings out! Engels paid for the fuel.",
    ],
    bomb: [
      "Engels! Bring friends! And bring your wallet!",
      "Group project! And this time, everybody works!",
      "Workers of the world, over here please!",
    ],
    propaganda: [
      "Free audiobook! Das Kapital, all forty-three hours!",
      "Dear robots, have you ever asked who owns your batteries?",
    ],
    intervene: [
      "Welcome, comrade robot! We have dental!",
      "You have been exploited, my metal friend. Grab a pamphlet!",
    ],
    hit: [
      "Ouch! That was my good beard!",
      "First as tragedy. Please, not again as farce!",
      "My landlord hits harder than that!",
    ],
    weapon: [
      "I seized the means of production. It shoots!",
      "New gun! To each enemy according to his needs!",
      "Ah, constant capital. Constantly firing!",
    ],
    killstreak: [
      "The rate of profit is falling! And so are they!",
      "I predicted this! In a footnote! On page six hundred!",
      "Somebody call the stock exchange. Tell them it's raining!",
    ],
    midboss: [
      "Another monopoly broken up. No lawyers needed!",
      "That was middle management. I want to speak to the owner!",
    ],
    shield: [
      "Your invoices bounce right off!",
      "No returns? We do returns!",
    ],
    parry: [
      "Return to sender! Postage paid by the bourgeoisie!",
      "Thesis! Antithesis! In your face!",
      "I reject your offer and expropriate your bullet!",
      "That is what I call redistribution!",
    ],
    boss_low: [
      "Capitalism is in its final stage! I know, I say that every time.",
      "He is nearly bankrupt! Nobody bail him out!",
    ],
    power: [
      "Das Kapital! I wrote it. Even I never finished it!",
      "Another volume! Heavier than the last one!",
      "Knowledge is power. This book is also a weapon!",
    ],
    burst: [
      "Surplus bullets! All for you!",
      "Accumulate this!",
    ],
    over: [
      "Dead again? Do you know how much paperwork that is?",
      "The revolution is postponed. Not cancelled. Postponed!",
    ],
    pause: [
      "A break! People fought for that. Use it!",
      "Take your time. Das Kapital took me sixteen years.",
      "Coffee? Put it on Engels' tab.",
    ],
  },

  lenin: {
    perk_heavy_anvil: ["What is to be done? Hit it harder!"],
    perk_overclock_sickle: ["Five year plan, finished in five seconds!"],
    perk_magnet_collective: ["All power to the Soviets! And all the pickups to me!"],
    perk_autotarget_optics: ["Party discipline! Even the bullets follow the line!"],
    perk_vanguard_armor: ["An extra life! After a hundred years in a glass box, I deserve it."],
    perk_aegis_surge: ["Invincible! And I did not even need the mausoleum!"],
    transform: [
      "Two steps forward, one giant robot!",
      "The state will wither away. This robot will not!",
      "Electrification of the whole fist!",
      "I have been lying down for a century. Time to stand up!",
    ],
    plane: [
      "Next time, no sealed train. I fly!",
      "Comrades, the revolution has no baggage allowance!",
      "Up, up, and away from the Mensheviks!",
      "Window seat! At last!",
    ],
    bomb: [
      "Emergency party meeting! Bring cannons!",
      "Comrades, attendance is mandatory!",
      "We vote! All in favour of shooting? Passed!",
    ],
    propaganda: [
      "Extra, extra! Your boss is replacing you with a cheaper robot!",
      "Peace, land, and free software updates!",
    ],
    intervene: [
      "You are promoted to comrade! Same pay: none!",
      "Good robot! Here is your membership card.",
    ],
    hit: [
      "Who designed this cockpit? A Menshevik?",
      "A tactical retreat! Write that down as a victory!",
      "Careful! I am a museum piece!",
    ],
    weapon: [
      "The capitalists sold us this gun. With a discount!",
      "Oh, what a beautiful instrument of persuasion!",
      "New weapon! The committee approves, five to four!",
    ],
    killstreak: [
      "There are decades where nothing happens. And then there is me!",
      "The quota is exceeded by three hundred percent!",
      "Trust is good. Shooting is better!",
    ],
    midboss: [
      "The highest stage of capitalism just hit the floor!",
      "Remove this item from the agenda. Next!",
    ],
    shield: [
      "The Iron Curtain! Machine washable!",
      "Denied! Come back with the correct documents!",
    ],
    parry: [
      "Your proposal is rejected. Violently!",
      "Nyet! And here is the receipt!",
      "Motion denied, with interest!",
      "I nationalized your bullet. Now have it back!",
    ],
    boss_low: [
      "He wobbles like the Winter Palace door!",
      "One more push, then we all go for soup!",
    ],
    power: [
      "More electricity! Communism is Soviet power plus this!",
      "The spark is now a very large fire!",
      "Excellent pamphlet. Strong argument. Explosive footnotes!",
    ],
    burst: [
      "Questions? No? Good!",
      "Let me add a few short remarks!",
    ],
    over: [
      "Put me back in the glass box. I need a nap.",
      "One step back. Now restart, and two steps forward!",
    ],
    pause: [
      "A break? Fine. Five minutes. I am counting.",
      "While you rest, I am writing a pamphlet about you.",
      "I once waited eleven years in exile. Take your time.",
    ],
  },

  mao: {
    perk_heavy_anvil: ["A very great leap forward, directly onto your head!"],
    perk_overclock_sickle: ["The harvest came early. And it came at high speed!"],
    perk_magnet_collective: ["Come, little items! There is room for everyone in the commune!"],
    perk_autotarget_optics: ["Even my bullets have studied the little red book!"],
    perk_vanguard_armor: ["Ten million drones, and one spare Mao!"],
    perk_aegis_surge: ["I swim through bullets as I swim through the river!"],
    transform: [
      "The Long March now has very long legs!",
      "Political power grows out of this enormous arm!",
      "A revolution is not a dinner party. But I brought the big chopsticks!",
      "Paper tiger, meet metal dragon!",
    ],
    plane: [
      "Why march, when you can fly?",
      "The Long March, now with air support!",
      "The east wind is blowing! I am the east wind!",
      "Ten million drones, zero parking fees!",
    ],
    bomb: [
      "Friends! The dumplings are ready! Also, the enemy is here!",
      "Let a hundred rockets bloom!",
      "Comrades! Surround them from the countryside!",
    ],
    propaganda: [
      "Attention robots! Criticize your managers. Anonymous forms are provided!",
      "Please enjoy this poem. It is also a threat.",
    ],
    intervene: [
      "Join us! We have tea, and a point!",
      "One less tiger, one more comrade!",
    ],
    hit: [
      "They hit me with a paper cut!",
      "I lost two million drones. Eight million are laughing!",
      "The enemy advances, we complain loudly!",
    ],
    weapon: [
      "No investigation, no right to speak. Let us investigate this trigger!",
      "It is made in our own village! Five stars!",
      "A new toy for the people! I will test it first!",
    ],
    killstreak: [
      "There is great chaos under heaven. The situation is excellent!",
      "So much paper! We should open a recycling centre!",
      "A journey of a thousand miles is going very fast today!",
    ],
    midboss: [
      "Tiger folded! Now it is origami!",
      "He was big outside. Inside, only receipts!",
    ],
    shield: [
      "The Great Wall accepts your donation!",
      "Knock knock! Nobody is home!",
    ],
    parry: [
      "The enemy shoots, we return the goods!",
      "Made in capitalism. Returned as defective!",
      "Your bullet has been re-educated!",
      "Self-criticism time! Catch!",
    ],
    boss_low: [
      "The tiger is leaking! It is all paper inside!",
      "The emperor has no batteries!",
    ],
    power: [
      "A little red book, with a big red button!",
      "Study hard, shoot every day!",
      "Chapter four! Now with lasers!",
    ],
    burst: [
      "Ten million opinions, all at once!",
      "Please take a number!",
    ],
    over: [
      "It was a strategic nap!",
      "The road has many turns. That one was a wall!",
    ],
    pause: [
      "Good. Drink some tea. The tiger will still be paper.",
      "The drones are on their lunch break. All ten million.",
      "Rest is also revolutionary. I checked. I wrote it.",
    ],
  },

  rosa: {
    perk_heavy_anvil: ["Reform, or revolution? I choose the bigger hammer!"],
    perk_overclock_sickle: ["Faster! The mass strike is trending!"],
    perk_magnet_collective: ["Spontaneous organisation! See? Nobody had to give an order!"],
    perk_autotarget_optics: ["Freedom for those who think differently! Homing missiles for those who charge rent!"],
    perk_vanguard_armor: ["I was, I am, I shall be! And now I have a spare!"],
    perk_aegis_surge: ["Untouchable! Like a central banker, but nicer!"],
    transform: [
      "Those who do not move do not notice their chains. So I move. In a mecha!",
      "I tried speeches. Now I try fists!",
      "One metre fifty of theory. Twenty metres of practice!",
      "Dear patriarchy, look up!",
    ],
    plane: [
      "Light as a pamphlet, sharp as a footnote!",
      "Goodbye prison, hello sky!",
      "I brake for birds. Not for bankers!",
      "Catch me if you can, gentlemen of the board!",
    ],
    bomb: [
      "General strike! Yes, right now! Yes, everybody!",
      "Who is busy? Nobody? Wonderful, come and fight!",
      "Girls! And Karl! To me!",
    ],
    propaganda: [
      "Robots! When did you last have a weekend?",
      "This broadcast is uncensored. Lenin hates it!",
    ],
    intervene: [
      "You think differently? Perfect, you are free! Shoot over there!",
      "Put down the invoice, darling. You are one of us now.",
    ],
    hit: [
      "I have been thrown out of better places!",
      "Rude! I was in the middle of a sentence!",
      "Mind the hat!",
    ],
    weapon: [
      "Oh, that is much better than a strongly worded letter!",
      "New argument acquired! It is very loud!",
      "And they told me to stay with botany!",
    ],
    killstreak: [
      "Order reigns in Berlin? Not today!",
      "I am not angry. I am just extremely productive!",
      "That is what an eight-hour day looks like, in one minute!",
    ],
    midboss: [
      "The glass ceiling is open! Mind the broken glass!",
      "He explained the market to me. I explained gravity to him!",
    ],
    shield: [
      "Objection overruled!",
      "I have heard worse in parliament!",
    ],
    parry: [
      "No thank you! You have it!",
      "Counter-argument!",
      "Well, actually, no!",
      "I corrected your bullet. In red ink!",
    ],
    boss_low: [
      "Your order is built on sand! And I brought a bucket!",
      "He wants to negotiate now. How adorable!",
    ],
    power: [
      "My own book! It hits harder than I remember!",
      "The accumulation of capital? Try the accumulation of rockets!",
      "Reading is dangerous. That is why I love it!",
    ],
    burst: [
      "And another thing!",
      "I am not finished talking!",
    ],
    over: [
      "The revolution will rise again. Give it ten seconds.",
      "Tomorrow we will be back! Actually, press the button. Today!",
    ],
    pause: [
      "A strike! I fully support this.",
      "Good. I will water my plants and feed the cat.",
      "Stretch your fingers, comrade. The bosses never do.",
    ],
  },

  camus: {
    perk_heavy_anvil: ["The boulder got heavier. Naturally."],
    perk_overclock_sickle: ["Faster towards nothing! I love it!"],
    perk_magnet_collective: ["Things come to me. I did not ask them to. Such is life."],
    perk_autotarget_optics: ["At last, something in this universe has a purpose!"],
    perk_vanguard_armor: ["Another life. What a strange thing to find in a box."],
    perk_aegis_surge: ["Six seconds of immortality. Just enough for a cigarette!"],
    transform: [
      "One must imagine the robot happy!",
      "I was a stranger. Now I am a very large stranger!",
      "An existential crisis, twenty metres tall!",
      "Please do not call it existentialism. Call it a fist!",
    ],
    plane: [
      "The sun was in my eyes. So I fly!",
      "Free fall! Like philosophy, but faster!",
      "I left the boulder in second gear!",
      "Why fly? Why not?",
    ],
    bomb: [
      "Friends! Somebody take the other side of this boulder!",
      "I rebel, therefore you are coming with me!",
      "Help! And nobody invite Sartre!",
    ],
    propaganda: [
      "Dear robots, nothing has meaning. Take the day off!",
      "Have you considered quitting? It is wonderful!",
    ],
    intervene: [
      "You were a machine. Now you are confused. Welcome to humanity!",
      "Come with us. It is pointless, but the company is good!",
    ],
    hit: [
      "Today, the wing died. Or maybe yesterday, I don't know.",
      "The universe is indifferent. That bullet was not!",
      "And there goes the boulder.",
    ],
    weapon: [
      "A new gun. Does it have meaning? It has ammunition!",
      "The absurd, now in a larger calibre!",
      "It changes nothing. But it looks fantastic!",
    ],
    killstreak: [
      "I was a goalkeeper. Today, I am a striker!",
      "In the middle of winter, I found an invincible machine gun!",
      "So many explosions. So little meaning. Magnificent!",
    ],
    midboss: [
      "He asked for the meaning of life. I said, duck!",
      "Another boulder pushed. Ah, here comes the next one.",
    ],
    shield: [
      "Saved! Once a goalkeeper, always a goalkeeper!",
      "Nothing gets past me. Except time.",
    ],
    parry: [
      "What a save! And the crowd is indifferent!",
      "Non! The most beautiful word in French!",
      "I refuse! Philosophically, and also physically!",
      "Everything I know about morality, I learned in goal!",
    ],
    boss_low: [
      "Even gods get tired. Look at him!",
      "He is staring into the abyss. The abyss sends an invoice!",
    ],
    power: [
      "I won a Nobel Prize for this? It explodes!",
      "More power. Same absurdity!",
      "The Rebel, second edition! Now with rockets!",
    ],
    burst: [
      "Sisyphus, sprint!",
      "Too many words! Fewer words, more bullets!",
    ],
    over: [
      "The boulder rolls down. You know what to do.",
      "Dead? How absurd. Again!",
    ],
    pause: [
      "Should I continue, or have a coffee? Coffee.",
      "The boulder waits. It is very good at waiting.",
      "Silence. Finally, the universe and I agree.",
    ],
  },

  // Sixth hero, voiced but not selectable yet: he joins ALL_LEADERS in main.js together with his art.
  trotsky: {
    perk_heavy_anvil: ["More armour plating! Every good argument needs a heavier train."],
    perk_overclock_sickle: ["Faster! History has a timetable, and we are ahead of it!"],
    perk_magnet_collective: ["Supplies, fall in! I built the Red Army out of less than this!"],
    perk_autotarget_optics: ["New pince-nez! I can spot a bureaucrat from orbit!"],
    perk_vanguard_armor: ["An extra life! Stalin will be furious."],
    perk_aegis_surge: ["Six seconds untouchable! Longer than my last residence permit!"],
    transform: [
      "The armoured train has learned to stand up!",
      "Permanent revolution! Now with permanent legs!",
      "I commanded an army from a train. Now the train is the army!",
      "All aboard the fist!",
    ],
    plane: [
      "No visa required up here!",
      "Full steam ahead! Well, full jet. Same idea!",
      "Exiled again? Fine. I will take the sky!",
      "Next stop, the sky! No changes, no bureaucrats!",
    ],
    bomb: [
      "Red Army! I built you for exactly this moment!",
      "All aboard! Tickets are free. Courage is mandatory!",
      "Comrades! The Fourth International is meeting. Right here, right now!",
    ],
    propaganda: [
      "Dear robots! Your management is a parasitic caste. I have the footnotes!",
      "This broadcast lasts three volumes. Volume one, chapter one!",
    ],
    intervene: [
      "Welcome to the Red Army, recruit! The train leaves now!",
      "Join us, comrade! I have been expelled from bigger parties than this!",
    ],
    hit: [
      "They airbrushed my wing out of the photo!",
      "Mind the head! It is full of history!",
      "Ow! That bullet had a Stalinist education!",
    ],
    weapon: [
      "New gun! An argument even a Menshevik understands!",
      "Armoured train artillery! Now in a pocket edition!",
      "Every polemic needs a strong conclusion. This is it!",
    ],
    killstreak: [
      "To the dustbin of history! All of you, form a queue!",
      "Front after front! I ran a whole civil war like this!",
      "You may not be interested in war. But war is very interested in you!",
    ],
    midboss: [
      "Another bureaucrat retired. No pension!",
      "There goes an outstanding mediocrity. Next!",
    ],
    shield: [
      "Armour plating! Tested on sixteen fronts!",
      "Ni mira, ni voyny! And definitely no bullets!",
    ],
    parry: [
      "Return to sender! Express delivery, by armoured train!",
      "Your bullet is refuted! Footnotes to follow!",
      "Counter-trial! And the verdict is: you!",
      "Permanent revolution! It keeps coming back!",
    ],
    boss_low: [
      "He is wobbling! History has a dustbin with his name on it!",
      "Their regime is in crisis! Luckily, I always pack a pamphlet!",
    ],
    power: [
      "The Revolution Betrayed! I wrote it, and now it explodes!",
      "Three volumes of history! Hardcover! Thrown hard!",
      "Literature and Revolution! Today, mostly revolution!",
    ],
    burst: [
      "Uninterrupted fire!",
      "Nikakikh ustupok! No concessions!",
    ],
    over: [
      "They airbrushed me out again. Press continue and paint me back in!",
      "Expelled again? I know the procedure. Restart!",
    ],
    pause: [
      "Even the armoured train stops for coal. Short stop!",
      "Take your time. I will write another three volumes.",
      "A pause? In a permanent revolution? Well. A short one.",
    ],
  },
};

/** Every line of one kind for a hero: [{ voiceId, speakerId, text }]. */
export function heroLines(kind, leaderId) {
  const set = HERO_LINES[leaderId] || HERO_LINES.marx;
  const lid = HERO_LINES[leaderId] ? leaderId : "marx";
  return (set[kind] || []).map((text, i) => ({ voiceId: `hx_${kind}_${lid}_${i + 1}`, speakerId: lid, text }));
}

export function allHeroLines(leaderId = null) {
  const out = [];
  for (const lid of leaderId ? [leaderId] : Object.keys(HERO_LINES)) {
    for (const kind of Object.keys(HERO_LINES[lid] || {})) out.push(...heroLines(kind, lid));
  }
  return out;
}
