"""Original German curriculum; each tuple is German, English, blank, answer."""
UNITS = [
 ('Order at a café', '#58cc02', 'Use bitte to say please and danke to say thank you.', [
 ('Say hello', [('Hallo','Hello','___!','Hallo'),('Danke','Thank you','Vielen ___!','Dank'),('Guten Morgen','Good morning','Guten ___','Morgen')]),
 ('Order a drink', [('Kaffee','Coffee','Ein ___, bitte.','Kaffee'),('Tee','Tea','Ein ___, bitte.','Tee'),('Wasser','Water','Ein Glas ___','Wasser')]),
 ('Be polite', [('Bitte','Please','Kaffee, ___!','Bitte'),('Tschüss','Bye','___, bis morgen!','Tschüss'),('Ja','Yes','___, bitte.','Ja')]),
 ('At the café', [('Ein Kaffee, bitte','A coffee please','Ein ___, bitte','Kaffee'),('Die Milch','The milk','Die ___','Milch'),('Nein, danke','No thank you','Nein, ___','Danke')])]),
 ('Introduce yourself', '#1cb0f6', 'Ich means I; du means you. Use ich bin to introduce yourself.', [
 ('Meet someone', [('Ich bin Anna','I am Anna','Ich ___ Anna','bin'),('Wie heißt du','What is your name','Wie ___ du?','heißt'),('Ich heiße Max','My name is Max','Ich ___ Max','heiße')]),
 ('Talk about family', [('Meine Mutter','My mother','Meine ___','Mutter'),('Mein Vater','My father','Mein ___','Vater'),('Meine Schwester','My sister','Meine ___','Schwester')]),
 ('Describe people', [('Er ist nett','He is nice','Er ___ nett','ist'),('Sie ist klug','She is smart','Sie ist ___','klug'),('Ich bin müde','I am tired','Ich bin ___','müde')]),
 ('Make friends', [('Woher kommst du','Where are you from','Woher ___ du','kommst'),('Ich wohne in Berlin','I live in Berlin','Ich ___ in Berlin','wohne'),('Bis morgen','See you tomorrow','Bis ___','morgen')])]),
 ('Explore the city', '#ce82ff', 'Wo ist means where is; links and rechts mean left and right.', [
 ('Find places', [('Der Bahnhof','The train station','Der ___','Bahnhof'),('Die Schule','The school','Die ___','Schule'),('Der Park','The park','Der ___','Park')]),
 ('Ask directions', [('Wo ist der Park','Where is the park','Wo ___ der Park','ist'),('Nach links','To the left','Nach ___','links'),('Nach rechts','To the right','Nach ___','rechts')]),
 ('Travel around', [('Der Zug','The train','Der ___','Zug'),('Der Bus','The bus','Der ___','Bus'),('Eine Fahrkarte','A ticket','Eine ___','Fahrkarte')]),
 ('City adventure', [('Ich gehe nach Hause','I am going home','Ich ___ nach Hause','gehe'),('Das Hotel','The hotel','Das ___','Hotel'),('Gute Reise','Have a good trip','Gute ___','Reise')])])]

def exercises(words, variant):
    a,b,c = words[variant%3],words[(variant+1)%3],words[(variant+2)%3]
    return [
      ('choice', 'What does this mean?', a[0], [a[1],b[1],c[1]], a[1]),
      ('bank', 'Write this in English', b[0], b[1].split()+['today','very','and'], b[1]),
      ('match', 'Tap the matching pairs', '', [[w[0],w[1]] for w in words], {w[0]:w[1] for w in words}),
      ('blank', 'Complete the sentence', c[2], [c[3],a[3],b[3]], c[3]),
      ('type', 'Write this in German', a[1], [], a[0])]
