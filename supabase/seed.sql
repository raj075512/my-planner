-- Starting content for @pocketcalorie: the 5 text-wall reels already made,
-- each with 5 hook options and 5 caption options. Hook 1 / caption 1 are the
-- versions burned into / written for the current videos.
-- Run once after 0001_init.sql. ig_user_id and the token are set in Settings.

do $$
declare
  acc uuid;
  item uuid;
  tail text := E'\n\nfree on the App Store · first 7 scans free · pocketcalorie.com\n\n#caloriecounter #calorietracking #mealtracker #foodtracking #pocketcalorie';
  r record;
begin
  insert into public.accounts (username, display_name, language, timezone)
  values ('pocketcalorie', 'PocketCalorie', 'en', 'Asia/Kolkata')
  returning id into acc;

  -- Reels 3/day; carousels and slideshows 2/day. Every post is 2–4 h from the next:
  -- 07 R · 11 C · 13 S · 15 R · 19 C · 21 S · 23 R
  insert into public.schedule_slots (account_id, post_type, time_of_day) values
    (acc, 'reel', '07:00'), (acc, 'reel', '15:00'), (acc, 'reel', '23:00'),
    (acc, 'carousel', '11:00'), (acc, 'carousel', '19:00'),
    (acc, 'slideshow', '13:00'), (acc, 'slideshow', '21:00');

  for r in select * from (values
    (1, 'Burger 804', 'reels/textwall-01-burger-804.mp4',
      array['log dinner without typing a thing',
            'what if logging a meal took one photo?',
            'pov: you log a burger in one photo',
            'the laziest way to count calories',
            'one photo. that''s the whole log.'],
      array['log dinner without typing a thing 📸' || E'\n\n' || 'one photo of the plate before you eat and PocketCalorie shows the calories, protein, carbs and fat.',
            'burger night still counts 🍔' || E'\n\n' || 'snap it before the first bite and PocketCalorie estimates calories and macros for you.',
            'typing every ingredient into an app is why most people quit tracking.' || E'\n\n' || 'PocketCalorie works from one photo instead.',
            'photo → calories, protein, carbs, fat.' || E'\n\n' || 'that''s it. that''s the app.',
            'if logging meals feels like homework, try one photo instead.' || E'\n\n' || 'PocketCalorie does the estimate.']),
    (2, 'Food Scale 478', 'reels/textwall-02-food-scale-478.mp4',
      array['no food scale. no scrolling through a long list.',
            'tracking calories without a food scale',
            'the food scale is why people quit tracking',
            'pov: you skip the scale and still log your lunch',
            'what if you didn''t have to weigh anything?'],
      array['no food scale. no scrolling through a long list of the same dish.' || E'\n\n' || 'snap your meal and PocketCalorie does the estimate for you.',
            'weighing every meal is a lot. one photo is not.' || E'\n\n' || 'PocketCalorie estimates calories and macros from the picture.',
            'your plate, one photo, an estimate in seconds.' || E'\n\n' || 'no scale needed.',
            'skip the scale for everyday meals.' || E'\n\n' || 'PocketCalorie gives you calories, protein, carbs and fat from a photo.',
            'tracking without the kitchen equipment 📸' || E'\n\n' || 'one photo and PocketCalorie logs it.']),
    (3, 'Dinner Out 497', 'reels/textwall-03-dinner-out-497.mp4',
      array['eating out shouldn''t mean giving up on tracking',
            'how to log restaurant food with one photo',
            'pov: dinner out and you still log it',
            'restaurant meals don''t come with a label',
            'one photo at the table, then back to the conversation'],
      array['eating out shouldn''t mean giving up on tracking.' || E'\n\n' || 'one photo at the table, then back to the conversation. PocketCalorie handles the rest.',
            'restaurant food has no nutrition label.' || E'\n\n' || 'take a photo and PocketCalorie estimates it for you.',
            'date night, work lunch, family dinner — log it with one photo.' || E'\n\n' || 'PocketCalorie does the estimate.',
            'don''t skip the log just because you''re out 🍝' || E'\n\n' || 'one photo with PocketCalorie.',
            'the meal you didn''t cook is the hardest to log.' || E'\n\n' || 'PocketCalorie makes it one photo.']),
    (4, 'Nobody Tells You 122', 'reels/textwall-04-nobody-tells-you-122.mp4',
      array['things nobody tells you about counting calories',
            'you don''t have to weigh everything',
            'calorie counting advice nobody gives you',
            'counting calories doesn''t have to be this hard',
            'stop making calorie tracking complicated'],
      array['things nobody tells you about counting calories: you don''t have to weigh everything.' || E'\n\n' || 'one photo is enough to log it with PocketCalorie.',
            'the simplest log is the one you actually keep doing.' || E'\n\n' || 'PocketCalorie logs a meal from one photo.',
            'calorie tracking tip: make logging take seconds, not minutes.' || E'\n\n' || 'one photo with PocketCalorie.',
            'you don''t need a spreadsheet to know what you ate.' || E'\n\n' || 'snap it with PocketCalorie.',
            'easy beats perfect when it comes to tracking 📸' || E'\n\n' || 'PocketCalorie estimates from a photo.']),
    (5, '11pm 417', 'reels/textwall-05-11pm-417.mp4',
      array['11pm and you can''t remember what you ate today',
            'trying to log your whole day at 11pm',
            'pov: it''s 11pm and your food log is empty',
            'the end-of-day calorie guessing game',
            'stop guessing what you ate at lunch'],
      array['11pm and you can''t remember what you ate today? next time take a photo before you eat.' || E'\n\n' || 'PocketCalorie turns it into calories and macros in seconds.',
            'logging from memory at night never works.' || E'\n\n' || 'take a photo before each meal and PocketCalorie does the rest.',
            'one photo per meal = no guessing at 11pm 🌙' || E'\n\n' || 'PocketCalorie estimates calories and macros.',
            'your camera remembers what you ate. let it log it.' || E'\n\n' || 'PocketCalorie works from photos.',
            'end the day with a full log, not a guess.' || E'\n\n' || 'snap meals with PocketCalorie.'])
  ) as t(pos, title, path, hooks, caps)
  loop
    insert into public.content_items (account_id, post_type, title, stage, queue_position, media_paths, selected_hook, selected_caption)
    values (acc, 'reel', r.title, 'ready', r.pos, '{}', 1, 1)
    returning id into item;
    for i in 1..5 loop
      insert into public.content_options (content_id, kind, idx, body) values
        (item, 'hook', i, r.hooks[i]),
        (item, 'caption', i, r.caps[i] || tail);
    end loop;
  end loop;
end $$;
