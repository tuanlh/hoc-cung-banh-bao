# -*- coding: utf-8 -*-
"""Noi dung 6 kich ban. Chay: python content.py  -> ghi ../<topic>.json (chua co 'part')."""
import json, os, string
L = "listen"
BYE = "goodbye"
AA = "[A](/ˈA/)"   # phien am 'A' (tranh bi doc thanh mao tu 'a') - chi dung o dong chu cai A

COMMON_GREET = [
    ("greet", "Hi there! Hello! I'm Teacher Anna. I'm so happy to see you!", 1200, None),
    ("greet", "Let's wave together! Wave, wave, wave!", 1500, None),
]
def chat(extra=None, third="Did you eat breakfast today?"):
    r = [("chat", "How are you today?", 5000, L),
         ("chat", "Oh, that's wonderful! I'm happy too!", 1000, None)]
    if extra: r += [("chat", extra[0], 5000, L), ("chat", extra[1], 1000, None)]
    r += [("chat", "What did you do today?", 5500, L),
          ("chat", "Wow! That sounds like so much fun!", 1200, None)]
    if third: r += [("chat", third, 5000, L), ("chat", "Yummy! I love breakfast too!", 1200, None)]
    return r
def word(w, an, sound_line, pause2=3000):
    """2 dong day 1 tu: lap lai tu 4 lan."""
    return [("teach", f"{an} {w}! {w.capitalize()}! Can you say, {w}?", 3500, L),
            ("teach", sound_line, pause2, L)]
def ask(q, resp, pause=5500):
    """Luot be noi/lam trong doi thuc: co hoi, im lang cho be (cue listen), roi khen chung (khong phu thuoc be lam gi)."""
    return [("ask", q, pause, L), ("askr", resp, 1000, None)]
def bye(wrap):
    return [("wrap", wrap, 800, None),
            ("bye", "Okay, it's time to go. Goodbye! See you soon! Bye bye!", 1500, BYE)]

T = {}

# ---------------- 1. hello ----------------
T["hello"] = COMMON_GREET + chat() + [
    ("intro", "Today, we'll learn some happy words. Are you ready? Let's go!", 1200, None),
    ("teach", "When we see a friend, we say, hello! Hello! Can you say, hello?", 3500, L),
    ("teach", "Great job! When we leave, we say, goodbye! Goodbye! Can you say, goodbye?", 3500, L),
    ("teach", "Wonderful! Hello, goodbye. Hello, goodbye!", 1500, None),
] + ask("Can you wave to me and say, hello? Hello!", "Great job! I love that!") + [
    ("teach", "In the morning, the sun comes up. We say, good morning! Good morning! Can you say, good morning?", 3500, L),
    ("teach", "Lovely! At night, the moon comes up. We say, good night! Good night! Can you say, good night?", 3500, L),
    ("teach", "Super! Good morning, good night. Good morning, good night!", 1500, None),
    ("teach", "When someone gives us a gift, we say, thank you! Thank you! Can you say, thank you?", 3500, L),
    ("teach", "Beautiful! And we answer, you're welcome! You're welcome! Can you say, you're welcome?", 3500, L),
    ("teach", "Nice! Thank you. You're welcome. Thank you. You're welcome!", 1500, None),
] + ask("Can you give me a big smile and say, thank you?", "Wow, I love that! Well done!") + [
    ("teach", "When we ask for something, we say, please! Please! Can you say, please?", 3500, L),
    ("teach", "Good! If we bump a friend, we say, sorry! Sorry! Can you say, sorry?", 3500, L),
    ("teach", "Nice! Please. Sorry. Please. Sorry!", 1500, None),
    ("teach", "Now, nod your head and say, yes! Yes! Can you say, yes?", 3500, L),
    ("teach", "Wow! Now, shake your head and say, no! No! Can you say, no?", 3500, L),
    ("teach", "Perfect! Yes, no. Yes, no!", 1500, None),
] + ask("Can you blow me a kiss and say, good night?", "Wonderful! You're so smart!") + [
    ("review", "Let's say them all! Hello! Goodbye! Good morning! Good night! Thank you! You're welcome! Please! Sorry! Yes! No!", 1500, None),
] + bye("You did a wonderful job today!")

# ---------------- 2. animals ----------------
T["animals"] = COMMON_GREET + chat(("Do you like animals?", "Me too! Animals are so cute!"), third=None) + [
    ("intro", "Today, let's meet some animal friends. Are you ready?", 1200, None),
] + word("dog", "A", "Good! A dog says, woof, woof! Can you woof?") \
  + word("cat", "A", "Great! A cat says, meow, meow! Can you meow?") \
  + word("fish", "A", "Wonderful! A fish swims, swish, swish! Can you swim like a fish?") \
  + word("bird", "A", "Nice! A bird says, tweet, tweet! Can you tweet?") \
  + ask("Can you make a cat sound? Meow, meow!", "Great job! I love that!") \
  + word("cow", "A", "Super! A cow says, moo, moo! Can you moo?") \
  + word("duck", "A", "Good! A duck says, quack, quack! Can you quack?") \
  + word("pig", "A", "Lovely! A pig says, oink, oink! Can you oink?") \
  + word("horse", "A", "Great! A horse says, neigh, neigh! Can you neigh?") \
  + ask("Can you flap your arms like a bird? Tweet, tweet!", "Wow, I love that! Well done!") + [
    ("review", "Let's say them all! Dog, cat, fish, bird, cow, duck, pig, horse! So many animals!", 1500, None),
] + ask("What is your favorite animal? Make its sound!", "Wonderful! You're so smart!") \
  + bye("You did a wonderful job today!")

# ---------------- 3. fruits-food ----------------
T["fruits-food"] = COMMON_GREET + chat(("Are you hungry?", "Oh, I'm a little hungry too!"), third="Did you eat breakfast today?") + [
    ("intro", "Today, let's talk about yummy food. Are you ready?", 1200, None),
] + word("apple", "An", "Good! A red apple. Crunch, crunch! Pretend to eat an apple!") \
  + word("banana", "A", "Great! A yellow banana. Peel the banana! Yum!") \
  + word("orange", "An", "Nice! A round orange. Juicy, juicy orange!") \
  + word("grapes", "Some", "Super! Purple grapes. Pop, pop, pop! Yum, grapes!") \
  + ask("Do you like apples? Rub your tummy and say, yum!", "Great job! I love that!") \
  + word("bread", "Some", "Good! Soft bread. Munch, munch! Yummy bread!") \
  + word("milk", "Some", "Wonderful! White milk. Glug, glug! Drink your milk!") \
  + word("egg", "An", "Great! A little egg. Crack, crack! Yummy egg!") \
  + ask("Can you pretend to drink some milk? Glug, glug, glug!", "Wow, I love that! Well done!") + [
    ("review", "Let's say them all! Apple, banana, orange, grapes, bread, milk, egg! Yum, yum, yum!", 1500, None),
] + ask("Show me your yummy face! Mmm, grapes!", "Wonderful! You're so smart!") \
  + bye("You did a wonderful job today!")

# ---------------- 4. things-toys ----------------
T["things-toys"] = COMMON_GREET + chat(("Do you have a toy at home?", "Oh, how nice! I love toys!")) + [
    ("intro", "Today, let's talk about toys and things. Are you ready?", 1200, None),
] + word("ball", "A", "Good! A round ball. Bounce, bounce! Can you bounce the ball?", 3500) \
  + word("car", "A", "Great! A fast car. Vroom, vroom! Can you drive the car?", 3500) \
  + word("doll", "A", "Nice! A pretty doll. Can you hug the doll?", 3500) \
  + ask("Do you have a ball? Show me, or pretend!", "Great job! I love that!") \
  + word("teddy bear", "A", "Wonderful! A soft teddy bear. Can you hug the teddy bear?", 3500) \
  + word("book", "A", "Super! A story book. Open the book! Read, read, read!", 3500) \
  + ask("Can you give your teddy bear a big hug? Or give me a hug!", "Wow, I love that! Well done!") + [
    ("play", "Now, let's play! Roll the ball! Vroom, vroom, car! Hug the doll! Hug the teddy bear! Read the book!", 3000, L),
    ("review", "Ball, car, doll, teddy bear, book! What fun toys!", 1500, None),
] + ask("What is your favorite toy? Show me!", "Wonderful! You're so smart!") \
  + bye("You did a wonderful job today!")

# ---------------- 5. numbers ----------------
NUM = "one two three four five six seven eight nine ten".split()
def num(n):
    return [("teach", f"Number {n}! Hold up {n} {'finger' if n=='one' else 'fingers'}. {n.capitalize()}! Can you say, {n}?", 3000, L)]
T["numbers"] = COMMON_GREET + chat(("How old are you? Show me with your fingers!", "Wow! You're so big!"), third=None) + [
    ("intro", "Today, let's count! Counting is so fun. Are you ready?", 1200, None),
] + sum([num(n) for n in NUM[:5]], []) + [
    ("count", "Let's count together! One, two, three, four, five! Count with me!", 3500, L),
] + ask("Can you hold up three fingers? Three!", "Great job! I love that!") \
  + sum([num(n) for n in NUM[5:]], []) + [
    ("count", "Let's count together! Six, seven, eight, nine, ten! Count with me!", 3500, L),
] + ask("Can you clap five times? One, two, three, four, five!", "Wow, I love that! Well done!") + [
    ("count", "Now, let's count all the way! One, two, three, four, five, six, seven, eight, nine, ten!", 3000, L),
    ("review", "Hooray! You counted to ten!", 1000, None),
] + ask("Can you hold up ten fingers? Ten!", "Wonderful! You're so smart!") \
  + bye("You did a wonderful job today!")

# ---------------- 6. alphabet ----------------
AW = "apple banana cat dog egg fish grapes horse ice-cream juice kite lion milk nest orange pig queen rabbit sun teddy-bear umbrella violin watermelon xylophone yo-yo zebra".split()
LET = string.ascii_uppercase
def lw(i):
    l = AA if LET[i] == "A" else LET[i]
    return f"{l}, {AW[i].replace('ice-cream','ice cream').replace('teddy-bear','teddy bear')}."
def group(idx):
    s = " ".join(lw(i) for i in idx)
    return [("teach", s, 900, None), ("teach", "Say it with me! " + s, 3000, L)]
groups = [list(range(i, min(i + 3, 26))) for i in range(0, 26, 3)]
T["alphabet"] = COMMON_GREET + [
    ("chat", "How are you today?", 4500, L),
    ("chat", "Oh, that's wonderful! I'm happy too!", 1000, None),
    ("chat", "What did you do today?", 5000, L),
    ("chat", "Wow! That sounds like so much fun!", 1000, None),
    ("intro", f"Today, let's learn the {AA}, B, C! Every letter has a friend word. Are you ready?", 1200, None),
]
for gi, g in enumerate(groups):
    T["alphabet"] += group(g)
    if gi == 2:
        T["alphabet"] += ask(f"Can you say, {AA}? Think of an apple! {AA}, apple!", "Great job! I love that!")
    if gi == 5:
        T["alphabet"] += ask("Can you say, M? Think of some milk! M, milk!", "Wow, I love that! Well done!")
T["alphabet"] += [
    ("review", ("Let's sing them all! " if k == 0 else "") + " ".join(lw(i) for i in rng), 1000 if k < 3 else 1500, None)
    for k, rng in enumerate([range(0, 7), range(7, 14), range(14, 20), range(20, 26)])
] + ask("Can you say, Z? Think of a zebra! Z, zebra!", "Wonderful! You're so smart!") \
  + bye("You learned the whole alphabet! Wonderful!")

def build():
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "scripts")
    for topic, rows in T.items():
        cnt, lines = {}, []
        for pre, text, pause, cue in rows:
            cnt[pre] = cnt.get(pre, 0) + 1
            lid = f"{pre}-{cnt[pre]}"
            ln = {"id": lid, "text": text, "pauseAfterMs": pause}
            if cue == "listen" or cue == "goodbye": ln["cue"] = cue
            lines.append(ln)
        d = {"topic": topic, "version": "1.0-draft", "voice": "af_heart", "speed": 0.9, "lines": lines}
        with open(os.path.join(out, topic + ".json"), "w", encoding="utf8") as f:
            f.write("{\n" + "".join(f'  "{k}": {json.dumps(v, ensure_ascii=False)},\n' for k, v in d.items() if k != "lines")
                    + '  "lines": [\n' + ",\n".join("    " + json.dumps(l, ensure_ascii=False) for l in lines) + "\n  ]\n}\n")
        print(topic, len(lines), "lines")
if __name__ == "__main__":
    build()
