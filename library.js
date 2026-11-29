/* Ready-made habits for the "Quick habits" picker.
 * Fields: n = name, d = description, e = icon, c = category,
 *         p = period (day/week/month), t = times, u = unit (optional),
 *         pop = shown under "Popular", neg = limit/quit habit (stay at or under t)
 */
window.HABIT_LIBRARY = (() => {
  const P = [];
  const add = (c, list) => list.forEach(([n, d, e, p, t, extra]) => P.push({ n, d, e, c, p, t, ...(extra || {}) }));

  add('Fitness & Movement', [
    ['Go for a run', 'Run at an easy pace to build endurance', '🏃', 'week', 3, { pop: 1 }],
    ['Hit the gym', 'Strength session at the gym', '🏋️', 'week', 3, { pop: 1 }],
    ['Go for a walk', 'Take a refreshing walk outside', '🚶', 'day', 1, { pop: 1 }],
    ['Quick stretch', 'Stretch to loosen up your body', '🤸', 'day', 3, { pop: 1 }],
    ['10,000 steps', 'Move enough to hit your step goal', '👟', 'day', 1],
    ['Morning yoga', 'Start the day with a short yoga flow', '🧘', 'day', 1],
    ['Push-ups', 'Do a set of push-ups', '💪', 'day', 3],
    ['Plank', 'Hold a plank to build core strength', '🧱', 'day', 1],
    ['Cycling', 'Ride your bike', '🚴', 'week', 2],
    ['Swimming', 'Swim some laps', '🏊', 'week', 2],
    ['Take the stairs', 'Skip the lift, use the stairs', '🪜', 'day', 1],
    ['Hike', 'Get out on a trail', '🥾', 'month', 2],
    ['Play a sport', 'Football, basketball, badminton…', '⚽', 'week', 1],
    ['Dance', 'Dance to a few songs', '💃', 'week', 2],
    ['Mobility work', 'Hips, shoulders and spine mobility', '🦴', 'day', 1],
    ['Long run', 'Your longest run of the week', '🏅', 'week', 1],
    ['Skip rope', 'Jump rope for a few minutes', '🪢', 'day', 1],
    ['Stand up hourly', 'Stand and move every hour', '⏱️', 'day', 6],
  ]);

  add('Health', [
    ['Drink water', 'Drink enough water to stay hydrated', '💧', 'day', 8, { pop: 1, u: 'glasses' }],
    ['Brush teeth', 'Brush your teeth twice daily', '🪥', 'day', 2, { pop: 1 }],
    ['Floss teeth', 'Floss your teeth daily', '🦷', 'day', 1, { pop: 1 }],
    ['Get good sleep', '7–8 hours of quality rest', '😴', 'day', 1, { pop: 1 }],
    ['Take a shower', 'Stay fresh and clean', '🚿', 'day', 1, { pop: 1 }],
    ['Take vitamins', 'Take your daily vitamins', '💊', 'day', 1],
    ['Sunlight', 'Get morning sunlight for 10 minutes', '☀️', 'day', 1],
    ['Sleep before 11', 'Be in bed before 11 pm', '🛏️', 'day', 1],
    ['Wake up early', 'Get up at your target time', '⏰', 'day', 1],
    ['Skincare', 'Cleanse and moisturise', '🧴', 'day', 2],
    ['Posture check', 'Sit and stand up straight', '🧍', 'day', 3],
    ['Eye break', 'Look away from screens for 20 seconds', '👀', 'day', 4],
    ['Check blood pressure', 'Measure and note your blood pressure', '🩺', 'week', 1],
    ['Weigh in', 'Step on the scale', '⚖️', 'week', 1],
  ]);

  add('Nutrition', [
    ['Eat fruit', 'Have a serving of fruit', '🍎', 'day', 2],
    ['Eat vegetables', 'Fill half your plate with veggies', '🥦', 'day', 3, { u: 'servings' }],
    ['Healthy breakfast', 'Start the day with a real breakfast', '🍳', 'day', 1],
    ['Eat protein', 'Include protein in each meal', '🥚', 'day', 3],
    ['Cook at home', 'Make a meal yourself', '🍲', 'week', 4],
    ['Meal prep', 'Prepare meals for the week', '🥡', 'week', 1],
    ['Green tea', 'Swap a coffee for green tea', '🍵', 'day', 1],
    ['Eat mindfully', 'Eat without screens', '🍽️', 'day', 1],
    ['Fibre', 'Eat whole grains, beans or lentils', '🌾', 'day', 1],
    ['Track meals', 'Log what you eat', '📝', 'day', 3],
  ]);

  add('Mind & Learning', [
    ['Read books', 'Read books to expand your knowledge', '📖', 'day', 1, { pop: 1 }],
    ['Meditate', 'Meditate to clear your mind', '🪷', 'day', 1, { pop: 1 }],
    ['Journal', 'Write down your thoughts', '✍️', 'day', 1],
    ['Gratitude', 'Write three things you are grateful for', '🙏', 'day', 1],
    ['Learn a language', 'Practise a new language', '🗣️', 'day', 1],
    ['Practice instrument', 'Play your instrument', '🎸', 'day', 1],
    ['Online course', 'Do one lesson of a course', '🎓', 'week', 3],
    ['Breathing exercise', 'A few minutes of slow breathing', '🌬️', 'day', 2],
    ['Prayer', 'Take time to pray', '📿', 'day', 1],
    ['Learn something new', 'Watch or read something educational', '🧠', 'day', 1],
    ['Puzzle', 'Do a crossword, sudoku or chess puzzle', '🧩', 'day', 1],
    ['Draw or paint', 'Make something creative', '🎨', 'week', 3],
    ['Podcast', 'Listen to an educational podcast', '🎧', 'week', 3],
    ['Write', 'Write for your blog, book or ideas', '🖋️', 'day', 1],
  ]);

  add('Productivity', [
    ['Plan your day', 'Write your top 3 tasks', '🗓️', 'day', 1],
    ['Deep work', 'One focused block without distractions', '🎯', 'day', 2],
    ['Inbox zero', 'Clear your inbox', '📥', 'day', 1],
    ['Review the week', 'Look back and plan ahead', '🔁', 'week', 1],
    ['Code', 'Work on a coding project', '💻', 'day', 1],
    ['Side project', 'Spend time on your side project', '🚀', 'week', 3],
    ['Study', 'Focused study session', '📚', 'day', 2],
    ['No snooze', 'Get up on the first alarm', '🔔', 'day', 1],
    ['Tidy desk', 'Clear your workspace', '🗂️', 'day', 1],
    ['Pomodoro', 'Complete a 25-minute focus session', '🍅', 'day', 4],
  ]);

  add('Self-care & Home', [
    ['Make your bed', 'Start the day with a small win', '🛏️', 'day', 1],
    ['Clean up', '10 minutes of tidying', '🧹', 'day', 1],
    ['Do laundry', 'Wash, dry and put away', '🧺', 'week', 1],
    ['Water plants', 'Look after your plants', '🪴', 'week', 2],
    ['Digital detox hour', 'One hour with no phone', '📵', 'day', 1],
    ['Nature time', 'Spend time outdoors', '🌳', 'week', 3],
    ['Nap', 'Short power nap', '💤', 'week', 2],
    ['Hobby time', 'Do something just for fun', '🎲', 'week', 2],
    ['Take a bath', 'Relax in a warm bath', '🛁', 'week', 1],
  ]);

  add('Social', [
    ['Call family', 'Call your parents or relatives', '📞', 'week', 1],
    ['Message a friend', 'Check in with a friend', '💬', 'day', 1],
    ['Act of kindness', 'Do something kind for someone', '🤝', 'day', 1],
    ['Quality time', 'Undistracted time with loved ones', '❤️', 'week', 3],
    ['Volunteer', 'Help in your community', '🙌', 'month', 2],
    ['Meet new people', 'Start a conversation', '👋', 'week', 1],
    ['Compliment someone', 'Say something nice', '🌟', 'day', 1],
  ]);

  add('Finance', [
    ['Track spending', 'Log what you spent today', '🧾', 'day', 1],
    ['Save money', 'Put money into savings', '💰', 'week', 1],
    ['No-spend day', 'Spend nothing that is not essential', '🪙', 'week', 2],
    ['Check budget', 'Review your budget', '📊', 'week', 1],
    ['Invest', 'Add to your investments', '📈', 'month', 1],
    ['Learn about money', 'Read about personal finance', '🏦', 'week', 1],
  ]);

  const N = [];
  const neg = (c, list) => list.forEach(([n, d, e, t, u, pop]) => N.push({ n, d, e, c, p: 'day', t, neg: 1, u, pop }));

  neg('Stop', [
    ['Stop drinking', 'Avoid alcohol', '🍺', 0, '', 1],
    ['Stop smoking', 'Quit smoking completely', '🚭', 0, '', 1],
    ['Stop staying up late', 'Keep a healthy sleep schedule', '🌙', 0, '', 1],
    ['Stop vaping', 'Quit vaping', '💨', 0],
    ['No fast food', 'Skip fast food', '🍔', 0],
    ['No soda', 'Skip fizzy drinks', '🥤', 0],
    ['No gambling', 'Stay away from betting and gambling', '🎰', 0],
    ['Stop nail biting', 'Keep your hands away from your mouth', '💅', 0],
    ['No impulse buys', 'Don’t buy things you didn’t plan', '🛍️', 0],
    ['No phone in bed', 'Keep the phone out of bed', '📱', 0],
    ['No complaining', 'Catch yourself and reframe', '🤐', 0],
    ['No snacking at night', 'Kitchen closes after dinner', '🌃', 0],
  ]);

  neg('Limit', [
    ['Limit sugar', 'Cut down on sugar', '🍰', 1, 'servings', 1],
    ['Limit junk food', 'Reduce unhealthy food', '🍕', 2, 'servings', 1],
    ['Limit screen time', 'Reduce time on devices', '📵', 3, 'hours', 1],
    ['Limit social media', 'Less scrolling, more living', '📲', 1, 'hours', 1],
    ['Limit coffee', 'Keep caffeine in check', '☕', 2, 'cups'],
    ['Limit TV', 'Watch less TV', '📺', 1, 'hours'],
    ['Limit gaming', 'Keep gaming time in check', '🎮', 1, 'hours'],
    ['Limit takeout', 'Order in less often', '🥡', 1],
    ['Limit swearing', 'Mind your language', '🙊', 2],
    ['Limit news', 'Check the news less', '🗞️', 1],
  ]);

  return { positive: P, negative: N };
})();
