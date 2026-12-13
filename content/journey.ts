import type { Chapter } from "./catalog";
type Act = {
  title: string;
  stakes: string;
  relationship: string;
  growth: string;
  question: string;
  mission: string;
  discoveries: [string, string, string];
  cliffhanger: string;
  turns: [string, string, string, string, string, string];
  paths: [string, string];
};
const journeys: Record<string, { title: string; acts: [Act, Act, Act] }> = {
  suitcase: {
    title: "From lost to connected",
    acts: [
      {
        title: "The first brave sentence",
        stakes:
          "This is your first trip on your own. Your blue notebook holds the plans you were too nervous to tell anyone about—and it is inside the missing suitcase.",
        relationship:
          "The attendant becomes your first ally when you let her help.",
        growth:
          "You arrived hoping nobody would speak to you. Now someone knows what you need, and you have chosen your own next step.",
        turns: [
          "The luggage belt clicks to a stop. Everyone else is leaving. A blue case turns past you for the third time—but yours was red. The attendant catches your eye. This time, you do not look away.",
          "The attendant puts down her pen and turns toward you. Your first sentence has made this her problem too. She wheels over the blue case. Is this the one?",
          "It is not your bag. As she turns the tag, a name appears: Mateo. A folded café receipt and a train ticket slip from the handle. Someone else may be searching for you.",
          "You tuck your chosen lead into your pocket. The attendant unfolds a city map, but waits for you to ask where to begin. A place on paper becomes a place you can reach.",
          "She draws one small circle on the map. Before you leave, you notice the other lead has a location too. One more question could save a long wrong turn.",
          "A short practice scene: just beyond arrivals, another traveller is looking for a phone. Imagine asking for your own missing phone. Change the object; keep the sentence that got someone to listen.",
        ],
        paths: [
          "You fold the café receipt into your pocket. You are still at the airport, but you now have somewhere to go.",
          "You keep the train ticket. You are still at the airport, but the station is now your first lead.",
        ],
        question: "Why is someone else carrying a suitcase like yours?",
        mission: "Find the owner of the blue case before you leave arrivals.",
        discoveries: [
          "Your bag is red; the blue notebook inside can identify it.",
          "The blue case belongs to Mateo. A café receipt and a train ticket offer two leads.",
          "You have a first destination and a second lead to check.",
        ],
        cliffhanger:
          "Two scraps of paper. One stranger. Which lead will still be useful when you arrive?",
      },
      {
        title: "A stranger becomes a lead",
        stakes:
          "The papers in the blue bag belong to another traveller with plans of his own. To find him, you must turn a few clues into a conversation.",
        relationship:
          "A busy worker starts treating you as a person, rather than another interruption.",
        growth:
          "You have a meeting place and a time. More importantly, you have learned that asking one clear question can make a stranger want to help.",
        turns: [
          "The counter is busy; it would be easy to leave without asking. You make one clear request. The worker looks up, and the paper in your hand finally gets noticed.",
          "The worker sets your request aside and glances at the name tag. You ask for Mateo. The puzzled look changes: yes, someone remembers him.",
          "A hotel note emerges from behind the counter. A finger taps the time: 18:30. You repeat it carefully. This is the first clue that feels like an appointment rather than a guess.",
          "The worker turns the note so you can read the hotel name. Saying it back is your way of checking that the trail has not split in two.",
          "You are nearly ready to leave when the worker raises two fingers: two red bags. You check the meeting time once more. Your notebook may be the only way to tell the cases apart.",
          "A short practice scene: on a departure board nearby, a different train is listed. Ask when it leaves. The words that helped you confirm a meeting can help you plan the next journey.",
        ],
        paths: [
          "You follow the receipt to the café counter, bringing the hotel note with you. The waiter checks the printed details.",
          "You follow the ticket to the station kiosk, bringing the hotel note with you. The clerk checks the same meeting against the ticket.",
        ],
        question: "Is Mateo still nearby—or have you just missed him?",
        mission:
          "Turn the receipt or ticket into a confirmed place and meeting time.",
        discoveries: [
          "A worker recognises Mateo’s name. You are following a real person.",
          "The meeting is at Hotel Luna at 18:30.",
          "Two red bags are being held at the same hotel. The notebook will matter.",
        ],
        cliffhanger:
          "At the hotel, two red suitcases wait side by side. From the outside, either one could be yours.",
      },
      {
        title: "Find your bag—and your voice",
        stakes:
          "Two red suitcases are waiting at the hotel. Getting yours back now means speaking up, checking a detail, and being kind about somebody else's mistake.",
        relationship:
          "The person you thought was a problem becomes someone you can understand.",
        growth:
          "When the bag is finally yours, you open the blue notebook. The journey now contains a conversation you would once have avoided.",
        turns: [
          "Two red suitcases stand at reception. Beside them, Mateo is holding a tag and looking just as uncertain as you felt at arrivals. You step forward and explain why you are here.",
          "The receptionist checks the appointment. You recognise the time before the question has finished. The clue you worked to understand is now something you can say.",
          "Both luggage tags are smudged. Mateo reaches toward one bag, then stops. You remember the blue notebook: the private detail nobody could guess from the outside.",
          "The case opens just enough to show the notebook. Your plans are still inside. Mateo takes a step back so you can say that this bag is yours.",
          "Mateo shows you his own sketchbook. He was afraid he had lost his plans too. A polite apology gives both of you permission to smile at the mistake.",
          "A short practice scene: before leaving reception, imagine two notebooks on a shared table. Identify your own. The important change is that you no longer wait for somebody else to speak for you.",
        ],
        paths: [
          "You choose to speak to Mateo yourself. He listens, surprised by the traveller who has followed his clues all this way.",
          "You ask reception to bring you together. Accepting help does not make the conversation any less yours.",
        ],
        question:
          "Can one small detail bring two strangers back to their own lives?",
        mission:
          "Identify your suitcase, resolve the mix-up and speak for yourself.",
        discoveries: [
          "Both travellers have arrived for the same 18:30 meeting.",
          "Your blue notebook distinguishes your bag from the other red suitcase.",
          "The mix-up is resolved through a clear explanation and a kind apology.",
        ],
        cliffhanger:
          "You open the notebook to its first blank page. There is something new to write: the day you stopped waiting and began asking.",
      },
    ],
  },
  letter: {
    title: "From outsider to invited guest",
    acts: [
      {
        title: "Answer the invitation",
        stakes:
          "You love stories, but joining a room full of strangers is another matter. The letter under your door might be an invitation—or an easy excuse to stay home.",
        relationship:
          "Your neighbour notices your curiosity before you admit it to yourself.",
        growth:
          "The letter is no longer a puzzle you are solving alone. You have spoken to a neighbour and chosen a place to begin.",
        turns: [
          "The envelope slides under your door without a knock. You wait for footsteps; none come. Elena sees you turn the torn address over in your hands. A greeting could keep her from disappearing downstairs.",
          "Elena stops. You lift the letter instead of hiding it behind your back. When you name what you found, she smiles as if she has seen an envelope like this before.",
          "She points to a word beside the torn edge: the bookshop. You could go back inside and forget the whole thing. Instead, you ask where it is.",
          "The bookshop and library sit close together. Elena sketches the corner on the back of an old receipt. You check the landmark so that you can picture the walk.",
          "There are three almost identical doors on the sketch. Elena taps one. You ask which door matters, taking the invitation seriously for the first time.",
          "A short practice scene: on the way downstairs, imagine asking for a café on another street. Finding a new place can start with a question you already know.",
        ],
        paths: [
          "You choose the bookshop. The library remains a useful landmark on the way.",
          "You choose the library. Its shelves may hold a different way into the same mystery.",
        ],
        question:
          "Who wants you at a reading—and why leave half the address missing?",
        mission:
          "Follow the invitation out of your apartment and find someone who can read the clue.",
        discoveries: [
          "The envelope is an invitation to a midnight reading.",
          "A bookshop and a library share the first part of the address.",
          "You have chosen a person who may know the missing detail.",
        ],
        cliffhanger:
          "The clue leads to a book with a folded page. Inside is the missing half of the invitation.",
      },
      {
        title: "Ask to hear it again",
        stakes:
          "The invitation gives you fragments: a place, a day, and a late hour. You want to belong, but first you must stop pretending that you understood everything.",
        relationship:
          "A bookseller or librarian makes space for you by slowing down and repeating a detail.",
        growth:
          "You have the address, the day and the time. Asking someone to repeat themselves has opened a door rather than closed one.",
        turns: [
          "A folded page lies beside a copy of your invitation. Your helper recognises the paper, but does not rush to explain. You ask for the missing address.",
          "The street is found. Then a finger taps a short word beside the date. Is the reading today? You check before an assumption carries you to the wrong evening.",
          "The clock in the shop ticks into the silence. Midnight. Saying the hour aloud makes the secretive invitation feel suddenly real.",
          "Your helper explains the entrance too quickly. You almost nod. Instead, you ask to hear it again; the page stays on the desk and the explanation slows.",
          "This time you catch the day. You confirm it, and your helper turns the invitation over. A blank line waits where a guest’s name should be.",
          "A short practice scene: a second invitation says tomorrow. Ask about its time without confusing it with tonight’s reading. You are beginning to check meaning, rather than collect familiar sounds.",
        ],
        paths: [
          "You ask the bookseller to explain the clue. A page is held open while you listen again.",
          "You ask the librarian to explain it. The invitation stays on the desk until you are ready.",
        ],
        question:
          "A midnight invitation sounds clear—until one small word changes the plan.",
        mission:
          "Recover the address, then confirm the day and time instead of pretending to understand.",
        discoveries: [
          "The torn address belongs to a lantern-lit courtyard.",
          "The reading is today, at midnight.",
          "Asking for repetition turns a hurried explanation into a plan you understand.",
        ],
        cliffhanger:
          "On the completed invitation is an empty line: “Your name.” The last missing part of the invitation is yours to fill.",
      },
      {
        title: "Let them know your name",
        stakes:
          "The courtyard is full of people who seem to know one another. Your invitation got you this far; your next few words will make you part of the evening.",
        relationship:
          "The reading host welcomes a person, rather than merely checking a letter.",
        growth:
          "You arrived with a letter and a reason to stay outside. You leave with people to greet the next time you pass this courtyard.",
        turns: [
          "The courtyard glows behind an open doorway. People inside seem to know one another. The host looks up. In this scene you are Ana; saying your name is the last clue only you can give.",
          "The host repeats your name and moves a book from an empty chair. You check that this is the courtyard on the invitation. The chair remains waiting.",
          "The doorway is open, yet you hesitate. Asking to come in is a small sentence with a much larger meaning. The host steps aside.",
          "You show the letter. The host recognises Elena’s handwriting and nods. It was meant for you after all.",
          "Elena appears beside the lanterns. She tells you that every guest once arrived with half an address and nobody to greet. You accept the invitation to sit with them.",
          "A short practice scene: at a different gathering, confirm a simple invitation. You have practised getting through a doorway; now you know that a few words can help you stay.",
        ],
        paths: [
          "You choose to present the letter yourself. The host waits for your words, not a perfect speech.",
          "You ask Inés to introduce you. A friendly face helps you make the first connection, and you take the next step yourself.",
        ],
        question: "Was the invitation really meant for you?",
        mission:
          "Introduce Ana, step inside and discover why the invitation was sent.",
        discoveries: [
          "Your character is Ana, and the host has a place for you.",
          "The letter is your invitation; you do not need to prove that you already belong.",
          "Elena sent the letter. Every guest’s first visit began with an unfinished invitation.",
        ],
        cliffhanger:
          "Elena leaves one more envelope beside you. “For the next new neighbour,” she says. This time, you know which door to knock on.",
      },
    ],
  },
  coast: {
    title: "From following signs to making plans",
    acts: [
      {
        title: "Choose a way forward",
        stakes:
          "You planned a seaside festival trip to prove you could travel on your own. A confusing station has made the whole idea feel less certain.",
        relationship:
          "A station worker turns a wall of unfamiliar signs into a conversation you can follow.",
        growth:
          "You still have a journey ahead, but you are no longer waiting for the station to make sense on its own.",
        turns: [
          "The train doors close on the far platform. Your festival map crumples in your hand. A worker pauses beside the board. Asking for help is the first decision of the trip.",
          "The worker points to a row on the board. You name the train, making sure the two of you are following the same line through the noise.",
          "The platform number is clear; the way to it is not. You ask where it is. The worker turns the map toward you instead of simply waving at the crowd.",
          "You take one step, then stop to check the direction. The worker points right. Repeating it is slower than guessing, but faster than missing another departure.",
          "The crowd starts moving. This time, you do not let it make the decision for you. You ask when the train leaves and give yourself a plan.",
          "A short practice scene: a second map marks another exit. Ask where it is. One clear question can turn a confusing station into a place you can navigate.",
        ],
        paths: [
          "You choose the train route. The board and platform directions become your next steps.",
          "You choose the bus route. The train remains a useful comparison, while the bus signs offer another way to the coast.",
        ],
        question: "Will a missed connection end the trip before it begins?",
        mission: "Choose a new route to the coast and find where it leaves.",
        discoveries: [
          "The missed connection is gone, but both train and bus routes remain.",
          "You know which platform or stop to look for.",
          "You have checked the departure time instead of following the crowd.",
        ],
        cliffhanger:
          "At the ticket desks, someone holds the same festival map as you. They look ready to give up and go home.",
      },
      {
        title: "Make a plan for two",
        stakes:
          "At the ticket desks, another traveller has the same festival map. You can keep travelling beside strangers—or make a small plan together.",
        relationship:
          "Your companion starts relying on your questions as much as you rely on theirs.",
        growth:
          "A ticket is only a small piece of paper. Asking about it has made room for a new travelling companion.",
        turns: [
          "The traveller with the matching map steps aside at the window. You offer to ask first. A polite request is enough to begin a plan neither of you had a minute ago.",
          "The clerk names the train fare: five euros. You repeat the number while your companion checks the other desk. This choice belongs to both of you.",
          "Your companion returns and stays beside you. You ask for two tickets. It is the first time on this trip that you have spoken for more than yourself.",
          "The bus costs less. You compare the prices aloud, giving your companion information they can use rather than waiting for them to decide everything.",
          "Now you say which transport you prefer. Your companion smiles: the plan has become a conversation, not two people silently following one another.",
          "A short practice scene: at another kiosk, ask for two drinks. The request that made room for a companion can work in a new setting too.",
        ],
        paths: [
          "You choose the train desk for your next question. Comparing the bus price still helps you explain the options.",
          "You choose the bus desk. The cheaper fare becomes part of a plan you can explain.",
        ],
        question: "Can a journey for one become a plan for two?",
        mission:
          "Compare fares, request two tickets and choose how to travel together.",
        discoveries: [
          "The other traveller wants to reach the same festival.",
          "The train fare is five euros, and you need two tickets.",
          "You have compared the bus and train and expressed your own preference.",
        ],
        cliffhanger:
          "As the coast comes into view, your companion folds away the map. “I almost went home,” they admit. Now it is your turn to suggest what happens next.",
      },
      {
        title: "Invite someone along",
        stakes:
          "You have reached the coast, but finding the festival is not the same as joining it. This time, you want to be the person who suggests the next step.",
        relationship:
          "You and your companion begin choosing things together rather than merely sharing a route.",
        growth:
          "The trip began with you following a crowd. It ends with an invitation that is your own.",
        turns: [
          "The station opens onto a bright street, but the sea is out of sight. Your companion waits for your idea. You ask where the plaza is.",
          "A volunteer points back toward the station and then around the corner. You check the landmark. For once, the station is helping you find something instead of lose it.",
          "Two sounds compete: music from one street, clattering plates from another. You ask where the music is before choosing the evening you want.",
          "Your companion lifts the folded map, ready to ask another stranger. You stop them with an invitation to the plaza. You have a plan to offer.",
          "They agree. You confirm the meeting point, and the last awkward pause between strangers disappears.",
          "A short practice scene: imagine suggesting a café in another town. The place changes; inviting someone to share it is a skill you are taking home.",
        ],
        paths: [
          "You choose the music event. The plaza becomes your meeting point before you join the sound.",
          "You choose the food stalls. You arrange to meet at the plaza before finding something to share.",
        ],
        question:
          "You reached the coast—but will you join the festival or watch from the edge?",
        mission:
          "Find the celebration and invite your companion into a plan of your own.",
        discoveries: [
          "The festival plaza is near the station.",
          "Music and food offer two different ways into the celebration.",
          "You have made and confirmed an invitation of your own.",
        ],
        cliffhanger:
          "Later, someone at the edge of the crowd studies a map. You recognise the look. Before they can turn away, you make room beside you.",
      },
    ],
  },
  market: {
    title: "From buying a gift to understanding a friend",
    acts: [
      {
        title: "Notice the small things",
        stakes:
          "You want Noa's picnic to feel thoughtful. The list in your hand looks simple, until every stall asks you to say what you want.",
        relationship:
          "The sellers begin helping when you show that you are willing to ask and listen.",
        growth:
          "The list is becoming a picnic. Each small request has also helped you notice the people making it possible.",
        turns: [
          "Noa’s shopping list is folded around a sketch of a little flower. “Something small,” the message says. At the first stall, you begin with an apple instead of trying to explain the whole surprise.",
          "Rosa places the fruit beside your list and waits. Bread is next. One familiar request gives the morning a rhythm.",
          "The scales are empty. You ask for a kilo of apples, and Rosa starts a small mountain of red and green fruit. The list is becoming something you can carry.",
          "A basket hangs beside the stall. You ask for a small one; the gift needs to fit beside the food, not replace it.",
          "Rosa notices the flower on the list. She smiles, but says nothing yet. You ask for cheese and keep the question about the sketch for later.",
          "A short practice scene: a different shopper needs a large basket. Imagine asking for it. You can change one detail without starting the conversation from nothing.",
        ],
        paths: [
          "You turn to the fruit stall for your first gift lead. Talking to Rosa gives the picnic a more personal direction.",
          "You turn to the craft stall for your first gift lead. Iker shows you how a small gift might fit beside the food.",
        ],
        question: "What would make a simple picnic feel like a welcome?",
        mission:
          "Gather the picnic food and find the first lead for Noa’s gift.",
        discoveries: [
          "Noa asked for a small gift, not an expensive one.",
          "The picnic needs fruit, bread and a small basket.",
          "Rosa’s fruit stall and Iker’s craft stall offer different gift leads.",
        ],
        cliffhanger:
          "At the bottom of Noa’s list is a crossed-out word: “myself.” Under it, someone has written “our new neighbour.”",
      },
      {
        title: "Choose with care",
        stakes:
          "There are more possible gifts than you can carry. Choosing well means asking about prices and deciding what will matter to Noa.",
        relationship:
          "A vendor becomes an adviser when you explain your choice instead of pretending to understand the price.",
        growth:
          "You leave with a choice you can explain. The care behind the gift matters more than its size.",
        turns: [
          "Two gifts lie on the counter. You could point at the larger one and hope. Instead, you ask what it costs.",
          "The vendor says two euros. You repeat the number and look back at the list. Spending thoughtfully starts with understanding what you heard.",
          "You ask for half a kilo rather than more food than the picnic needs. The choice leaves space in the basket and in the budget.",
          "The second gift costs less. You say the comparison aloud. The vendor realises you are making a choice, not searching for a word at random.",
          "You choose the cheaper option. Then the vendor notices “our new neighbour” on the list. This gift is part of a welcome Noa wants you to help create.",
          "A short practice scene: at another stall, ask for half a kilo of cheese. A quantity you understand is useful even when the conversation moves on.",
        ],
        paths: [
          "You choose the fruit seller's gift. Rosa sets it beside the food you have selected.",
          "You choose the craft seller's gift. Iker places the handmade detail where you can see it clearly.",
        ],
        question:
          "Is the best gift the one that costs more—or the one that shows you noticed?",
        mission:
          "Compare the gifts and keep the picnic within your fictional budget.",
        discoveries: [
          "The first price is two euros; asking prevents an expensive guess.",
          "You need only half a kilo, leaving room for the gift.",
          "Noa is preparing a welcome for a new neighbour, not a present for themself.",
        ],
        cliffhanger:
          "Iker recognises the little flower. Noa drew the same one on a welcome basket years ago—when Noa was the newcomer.",
      },
      {
        title: "Make the gift personal",
        stakes:
          "The shopping is almost finished. Noa is relying on you to help a new neighbour feel that this picnic has a place especially for them.",
        relationship:
          "You and Noa become partners in welcoming someone who does not know the group yet.",
        growth:
          "You began with a shopping list. You finish with something personal to share, and the words to invite a friend to it.",
        turns: [
          "The seller holds up the small basket beside Noa’s flower sketch. You say you like it. For the first time, the choice feels connected to the person who will receive it.",
          "A larger gift is offered. You decline politely: it is not what this welcome needs. You are choosing for someone, rather than simply buying something.",
          "The seller sets the small basket down again. You confirm it. Noa’s own first welcome was simple too; you want this one to feel just as personal.",
          "Your phone lights up with Noa’s name. You invite them to the park. A shopping list has become a moment you are arranging together.",
          "Noa checks whether the gift is ready. You confirm that you have it. At the park, the new neighbour notices the flower and stops hovering at the edge of the group.",
          "A short practice scene: at another picnic, tell someone you like the cheese. A welcome is made from small exchanges, not one perfect speech.",
        ],
        paths: [
          "You choose to attach a personal note. Its few words will make the gift feel unmistakably yours.",
          "You choose to arrange the basket as a surprise. You imagine the moment Noa notices what you have put together.",
        ],
        question: "Can a small basket tell someone they belong?",
        mission:
          "Make the gift personal, arrange the meeting and deliver the welcome.",
        discoveries: [
          "Noa values a thoughtful small basket more than an expensive gift.",
          "The park is your meeting place, and the gift is ready.",
          "The new neighbour recognises the flower: someone has made room for them.",
        ],
        cliffhanger:
          "At the picnic, Noa passes the empty shopping list around. This time, the new neighbour adds the first idea for the next one.",
      },
    ],
  },
  chef: {
    title: "From hiding mistakes to earning trust",
    acts: [
      {
        title: "Speak before you guess",
        stakes:
          "It is your first busy service with Eva. You want to look capable, but a mixed-up order is teaching you that looking certain and being useful are different things.",
        relationship:
          "Eva becomes a teammate when you stop trying to do everything without a question.",
        growth:
          "You have begun checking what people want instead of guessing. Eva can work with a question much more easily than a hidden mistake.",
        turns: [
          "A bell rings twice. Two cups wait beside two tickets, and Leo is looking toward the counter. Eva catches your nervous glance. Begin with a greeting; nobody needs a perfect performance.",
          "Eva hands you the first ticket: coffee. You request it clearly from the preparation area. One cup moves to the right place.",
          "The second ticket says tea. You name it before the cups can be swapped. Leo stops reaching for the coffee and looks relieved.",
          "Eva points to a small mark on the tea ticket: no sugar. You say the detail clearly. The smallest phrase so far may be the most useful.",
          "The rush eases for a breath. You mention that you like coffee, and Eva laughs: now she knows which cup to save for you after service.",
          "A short practice scene: in another café, request water politely. The same opening can help you even when nobody hands you a ticket.",
        ],
        paths: [
          "You choose to stay beside Eva at the counter. Listening together helps you check the order.",
          "You choose to check the stockroom. Finding the missing ingredients is another useful way to help.",
        ],
        question:
          "Can you help a busy café without hiding the things you do not understand?",
        mission:
          "Check the first drink orders before another wrong cup leaves the counter.",
        discoveries: [
          "There are two drink tickets: coffee and tea. Guessing would swap them.",
          "The tea needs no sugar; one small detail matters to the customer.",
          "Eva trusts a clear question more than a confident guess.",
        ],
        cliffhanger:
          "The cups are finally right. Then Eva lifts the tray—and discovers the bread is missing.",
      },
      {
        title: "Help the team move together",
        stakes:
          "The next tray is nearly ready, but the bread is missing. Your task is no longer to prove you can cope alone; it is to help the team know what happens next.",
        relationship:
          "The chef begins trusting you to ask clearly and keep the order of work visible.",
        growth:
          "The tray moves because you asked, checked and explained. Being useful has become a shared effort.",
        turns: [
          "The tray is heavy with cups and empty where the bread should be. Everyone is moving too quickly to notice. You ask where it is, and the chef stops to look.",
          "A carton waits beside the cups. You check that it is milk before it reaches the tray. This time, you would rather ask than create another mix-up.",
          "The chef lifts one cup. You ask for two. A small number changes the plan from a drink for one to the table that is waiting.",
          "Your chosen route brings you to the next pair of hands. You explain the first step: bread. The chef follows your order instead of guessing it.",
          "Coffee comes next. Two short instructions turn several busy people into a team moving the same tray.",
          "A short practice scene: at another counter, ask for one cup of milk. The quantity and drink change; your request can stay clear.",
        ],
        paths: [
          "You choose the route through the kitchen. You explain the sequence there before the tray goes out.",
          "You choose the route through the front counter. You explain the same sequence where the customer is waiting.",
        ],
        question:
          "The drinks are right. Can the team get one complete tray out together?",
        mission:
          "Find the bread, check quantities and explain the order of the work.",
        discoveries: [
          "The bread is missing from the tray; asking brings the team to the same problem.",
          "Two cups and the right milk are ready.",
          "Bread first, coffee next: the team now shares a clear sequence.",
        ],
        cliffhanger:
          "The tray reaches the table. A customer gently pushes one cup back. The final mistake needs a conversation, not faster hands.",
      },
      {
        title: "Own the mistake",
        stakes:
          "The corrected lunch is almost ready. The hardest part is admitting the mix-up and listening closely enough to put it right.",
        relationship:
          "A disappointed customer gets a reason to trust you again.",
        growth:
          "You finish your first service knowing that you can repair a conversation. Trust grew when you stopped pretending that nothing had gone wrong.",
        turns: [
          "The customer nudges the cup back without raising their voice. The kitchen door is close enough to hide behind. You stay and offer an apology.",
          "The reply arrives too quickly. Your face grows warm, but you say that you do not understand. The customer leans closer instead of turning away.",
          "You ask them to repeat. The explanation slows, and one important word finally becomes clear.",
          "Tea. You confirm the correction before touching another cup. The customer nods; the two of you are solving the same problem now.",
          "The replacement is ready. You hand it over politely and wait long enough to see the customer relax. The conversation, as well as the order, has been repaired.",
          "A short practice scene: at another counter, ask someone to repeat a request. You do not need to understand everything on the first attempt to keep a conversation moving.",
        ],
        paths: [
          "You choose to explain the mix-up yourself. The customer hears the apology directly from you.",
          "You ask the chef to help you apologise. Standing together gives you the confidence to finish the conversation.",
        ],
        question:
          "What earns trust after a mistake: looking certain, or listening?",
        mission:
          "Apologise, ask for clarification and confirm the replacement.",
        discoveries: [
          "An apology keeps the customer in the conversation.",
          "Repetition reveals the important detail: tea.",
          "The replacement is confirmed and handed over without another guess.",
        ],
        cliffhanger:
          "As service ends, Eva puts a fresh ticket beside you. “Together?” she asks. This time, you are ready to ask the first question.",
      },
    ],
  },
  firstday: {
    title: "From the wrong name badge to belonging",
    acts: [
      {
        title: "Let people know who you are",
        stakes:
          "Your character, Ana from Madrid, has come to help at a community event. The wrong name badge makes a new place feel even harder to enter.",
        relationship:
          "Marta begins seeing a new volunteer rather than a misplaced name badge.",
        growth:
          "The badge is corrected, but the real change is smaller and more important: somebody here now knows your name.",
        turns: [
          "The badge on your shirt belongs to someone else. Volunteers hurry past without noticing. In this story you are Ana. You step toward Marta and give her your name.",
          "Marta puts down a stack of blank badges and asks about you. Using the fictional profile, you tell her you are from Madrid. She starts writing your name.",
          "The first introduction is over. You greet the coordinator properly, and the desk begins to feel like somewhere you can stand instead of somewhere you are blocking.",
          "Marta offers another badge. This time, you check whether it is yours before pinning it on.",
          "Ana. You confirm the name, and Marta turns the badge so you can read it. One person here now knows who you are.",
          "A short practice scene: introduce Ana to another volunteer. Your next hello begins with something that has already worked.",
        ],
        paths: [
          "You choose the art workshop. It gives you a smaller group of people to meet first.",
          "You choose the welcome desk. Helping other arrivals gives your first morning a purpose.",
        ],
        question:
          "If even your badge is wrong, how will anyone know where you belong?",
        mission:
          "Introduce Ana, correct the badge and choose your first place to help.",
        discoveries: [
          "Your fictional character is Ana from Madrid.",
          "The badge can be corrected once Marta knows who you are.",
          "You have chosen a first role: the workshop or the welcome desk.",
        ],
        cliffhanger:
          "The badge finally says Ana. The two schedules on the wall, however, seem to describe two different mornings.",
      },
      {
        title: "Ask for your place in the plan",
        stakes:
          "Now that people know your name, you want to be useful. Two schedules seem to tell different stories about the morning.",
        relationship:
          "Luis and the team can include you once you tell them where the plan is unclear.",
        growth:
          "You have not solved the schedule by pretending to understand it. You have made yourself part of the team by asking.",
        turns: [
          "Luis points a visitor toward the entrance and almost sends you the same way. You explain that you work here. He turns the schedule around so you can join the planning.",
          "One sheet says meeting; the other lists a workshop. You name the meeting first. Perhaps the signs are describing two parts of the same morning.",
          "Ten o’clock. You repeat the time, and Luis marks it beside the meeting. The first piece of the plan settles into place.",
          "The next explanation is fast and full of gestures. You admit that you do not understand. Luis clears a space on the desk for both schedules.",
          "You ask him to repeat. Now he points to them in order: meeting, then workshop. The contradiction was a sequence you had not yet heard.",
          "A short practice scene: ask when another meeting begins. The useful habit is checking a plan before deciding you have missed it.",
        ],
        paths: [
          "You choose the art-room schedule. The workshop details become the part of the plan you can check.",
          "You choose the hall schedule. The welcome activity gives you a different view of the same morning.",
        ],
        question:
          "Are you late—or are the two schedules telling different parts of the plan?",
        mission: "Explain your role and clarify the morning schedule.",
        discoveries: [
          "You are here as a volunteer, not a visitor.",
          "The meeting is at ten; the workshop is a separate step.",
          "Asking for repetition reveals the order: meeting first, workshop afterward.",
        ],
        cliffhanger:
          "Before the doors open, a new arrival pauses at reception with a wrong badge. You recognise exactly how that feels.",
      },
      {
        title: "Become the person who welcomes others",
        stakes:
          "The event needs one more pair of hands. This is your chance to turn a confusing first day into a place where somebody else feels welcome.",
        relationship:
          "Sara begins relying on you to help other people find their place.",
        growth:
          "You arrived worried that you did not belong. Now you have helped someone else feel that they do.",
        turns: [
          "The doors will open soon. Chairs are still stacked against the wall. You ask for help arranging the room, and Sara brings two people over to join you.",
          "Everyone is ready to move, but in different directions. You explain that the meeting comes first. The chairs begin to form a circle.",
          "The workshop follows. Naming the next step gives the group a shared picture of the morning.",
          "The new arrival is still holding a wrong badge near the door. Earlier today you would have waited for Marta. Today, you invite them to the workshop yourself.",
          "You apologise for the mix-up with a smile. The newcomer smiles back: a small mistake is already becoming their first conversation.",
          "A short practice scene: suggest going to the café with someone new. The event can end without the welcome ending with it.",
        ],
        paths: [
          "You choose to host the welcome activity. Your first job is helping the next person feel less lost.",
          "You choose to help with the exhibition. Sara trusts you with a part of the opening.",
        ],
        question:
          "Can the person who felt lost become the person who welcomes someone else?",
        mission: "Help the team prepare, then make room for a new arrival.",
        discoveries: [
          "The team needs help, and you can ask for it clearly.",
          "Meeting first, workshop next: your explanation gets the room moving.",
          "You invited the next newcomer in instead of leaving them at the doorway.",
        ],
        cliffhanger:
          "The new volunteer looks down at their corrected badge, then up at you. Their first familiar face here is yours.",
      },
    ],
  },
};
function editionNames(text: string, c: Chapter) {
  return c.locale === "fr-FR"
    ? text
        .replaceAll("Lucía", "Camille")
        .replaceAll("Mateo", "Mathieu")
        .replaceAll("Hotel Luna", "Hôtel Lune")
    : text;
}
export function storyJourney(c: Chapter, node: number, route: number) {
  const story = journeys[c.storyId];
  if (!story) throw new Error(`Missing journey for ${c.storyId}`);
  const act = story.acts[c.number - 1];
  const index = node > 3 ? node - 1 : node;
  const payoff = `${c.endings[route]} ${act.growth}`;
  const earlier =
    c.number > 1 ? `Previously: ${story.acts[c.number - 2].paths[route]} ` : "";
  const beat =
    c.storyId === "coast" && c.number === 1 && route === 1 && node === 4
      ? "The bus is your choice, but the train remains a backup. You check the direction to its platform before comparing the ticket desks."
      : c.storyId === "coast" && c.number === 1 && route === 1 && node === 5
        ? "You ask when the backup train leaves. If the bus is full, you want another plan you can explain. The worker waits while you find the question."
        : act.turns[index];
  const narration =
    node < 0
      ? `${earlier}${c.opening} ${act.stakes}`
      : node === 3
        ? c.storyId === "market" && c.number === 1
          ? "Two paths are open. Your picnic shopping is under way. Now choose where to begin the gift search: the fruit stall or the craft stall."
          : `Two paths are open. You can ${c.routeLabels[0].toLowerCase()}, or ${c.routeLabels[1].toLowerCase()}. Which way will you take the story?`
        : node === 7
          ? `${payoff} ${act.cliffhanger}`
          : `${node === 4 ? act.paths[route] + " " : ""}${beat}`;
  const discoveries = story.acts.flatMap((a, i) =>
    i < c.number - 1
      ? a.discoveries
      : i === c.number - 1
        ? a.discoveries.slice(
            0,
            [1, 3, 6].filter((point) => node >= point).length,
          )
        : [],
  );
  return {
    narrationEn: editionNames(narration, c),
    episode: {
      question: editionNames(act.question, c),
      mission: editionNames(act.mission, c),
      discoveries: discoveries.map((text) => editionNames(text, c)),
      cliffhanger: node === 7 ? editionNames(act.cliffhanger, c) : null,
      payoff: node === 7 ? editionNames(payoff, c) : null,
    },
    journey: {
      title: story.title,
      act: act.title,
      stakes: editionNames(act.stakes, c),
      relationship: editionNames(act.relationship, c),
      growth: act.growth,
    },
  };
}
