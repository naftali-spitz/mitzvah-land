import type { Space } from '../types/game';

const p=(index:number,id:string,he:string,en:string,group:Space['group'],price:number,rents:number[],buildingCost:number):Space=>({index,id,type:'property',name:{he,en},group,price,rents,mortgage:Math.floor(price/2),buildingCost});
const s=(index:number,id:string,he:string,en:string):Space=>({index,id,type:'station',name:{he,en},price:200,rents:[25,50,100,200],mortgage:100});
const u=(index:number,id:string,he:string,en:string):Space=>({index,id,type:'utility',name:{he,en},price:150,mortgage:75});
const x=(index:number,id:string,type:Space['type'],he:string,en:string,extra:Partial<Space>={}):Space=>({index,id,type,name:{he,en},...extra});

export const board:Space[]=[
 x(0,'start','start','יוצאים לדרך','LET\'S GO!',{subtitle:{he:'קבל 200 זוזים',en:'Collect 200 Zuzim'}}),
 {...p(1,'bnei-brak','בני ברק','Bnei Brak','brown',60,[2,10,30,90,160,250],50),fact:{he:'בני ברק היא אחת הערים הצפופות ביותר בישראל.',en:'Bnei Brak is one of the most crowded cities in Israel.'}},
 x(2,'good-1','good','מעשה טוב','GOOD DEEDS'),
 {...p(3,'mea-shearim','מאה שערים','Mea Shearim','brown',60,[4,20,60,180,320,450],50),fact:{he:'השם "מאה שערים" לקוח מפרשת תולדות: "וימצא בשנה ההיא מאה שערים".',en:'The name Mea Shearim comes from a verse in Parshat Toldot: "he reaped a hundredfold."'}},
 {...x(4,'shabbat-shopping','bonus','קניות לשבת','SHABBAT SHOPPING',{bonus:50,subtitle:{he:'הכל מוכן לשבת! קבל 50',en:'Shabbat is ready! Collect 50'}}),fact:{he:'"מי שטרח בערב שבת — יאכל בשבת" (עבודה זרה ג.).',en:'"Whoever prepares on Erev Shabbat will eat on Shabbat" (Avodah Zarah 3a).'}},
 {...s(5,'ben-gurion','נמל התעופה בן גוריון','Ben Gurion Airport'),fact:{he:'נמל התעופה נקרא על שם דוד בן־גוריון, ראש הממשלה הראשון של ישראל.',en:'The airport is named after David Ben-Gurion, Israel\'s first prime minister.'}},
 {...p(6,'tiberias','טבריה','Tiberias','lightblue',100,[6,30,90,270,400,550],50),fact:{he:'טבריה היא אחת מארבע ערי הקודש, יחד עם ירושלים, חברון וצפת.',en:'Tiberias is one of the four holy cities, with Jerusalem, Hebron and Tzfat.'}},
 x(7,'mazal-1','mazal','מזל טוב','MAZAL TOV'),
 {...p(8,'meron','מירון','Meron','lightblue',100,[6,30,90,270,400,550],50),fact:{he:'בל"ג בעומר עולים רבים למירון, לציון רבי שמעון בר יוחאי.',en:'On Lag BaOmer many people go up to Meron, to the tomb of Rabbi Shimon bar Yochai.'}},
 {...p(9,'tzfat','צפת','Tzfat','lightblue',120,[8,40,100,300,450,600],50),fact:{he:'לפני כ־500 שנה הייתה צפת מרכז הקבלה, ושם נכתב "לכה דודי".',en:'About 500 years ago Tzfat was the centre of Kabbalah, and Lecha Dodi was written there.'}},
 x(10,'jail','jail','תקוע בפקק','STUCK IN TRAFFIC',{subtitle:{he:'או רק מבקר...',en:'Or just visiting...'}}),
 {...p(11,'ashdod','אשדוד','Ashdod','pink',140,[10,50,150,450,625,750],100),fact:{he:'באשדוד נמצא אחד משני הנמלים הגדולים של ישראל, יחד עם חיפה.',en:'Ashdod has one of Israel\'s two big seaports, together with Haifa.'}},
 {...u(12,'mekorot','מקורות','Mekorot'),fact:{he:'מקורות מפעילה את המוביל הארצי, שנחנך ב־1964.',en:'Mekorot runs the National Water Carrier, opened in 1964.'}},
 {...p(13,'netanya','נתניה','Netanya','pink',140,[10,50,150,450,625,750],100),fact:{he:'נתניה נקראה על שם נתן שטראוס, נדבן יהודי מארצות הברית.',en:'Netanya is named after Nathan Straus, a Jewish philanthropist from America.'}},
 {...p(14,'beit-shemesh','בית שמש','Beit Shemesh','pink',160,[12,60,180,500,700,900],100),fact:{he:'לפי ספר שמואל, ארון הברית חזר מהפלשתים לבית שמש.',en:'In the Book of Shmuel, the Ark of the Covenant came back from the Philistines to Beit Shemesh.'}},
 {...s(15,'jerusalem-central','תחנה מרכזית ירושלים','Jerusalem Central Station'),fact:{he:'התחנה המרכזית נמצאת בכניסה לירושלים, ליד גשר המיתרים.',en:'The Central Station sits at the entrance to Jerusalem, next to the Chords Bridge.'}},
 {...p(16,'kinneret','הכנרת','Sea of Galilee','orange',180,[14,70,200,550,750,950],100),fact:{he:'הכנרת היא אגם המים המתוקים הגדול בישראל.',en:'The Kinneret is Israel\'s largest freshwater lake.'}},
 x(17,'good-2','good','מעשה טוב','GOOD DEEDS'),
 {...p(18,'akko','עכו','Akko','orange',180,[14,70,200,550,750,950],100),fact:{he:'העיר העתיקה של עכו היא אתר מורשת עולמית של אונסק"ו.',en:'Akko\'s Old City is a UNESCO World Heritage Site.'}},
 {...p(19,'caesarea','קיסריה','Caesarea','orange',200,[16,80,220,600,800,1000],100),fact:{he:'את קיסריה בנה הורדוס כעיר נמל לפני כ־2,000 שנה.',en:'King Herod built Caesarea as a port city about 2,000 years ago.'}},
 x(20,'free','free','חניה בירושלים','FREE PARKING',{subtitle:{he:'נס גלוי',en:'A tiny miracle'}}),
 {...p(21,'hebron','חברון','Hebron','red',220,[18,90,250,700,875,1050],150),fact:{he:'בחברון קנה אברהם את מערת המכפלה — הקנייה הראשונה בארץ ישראל שמתוארת בתורה.',en:'In Hebron Avraham bought the Cave of Machpela — the first purchase of land in Eretz Yisrael told in the Torah.'}},
 x(22,'mazal-2','mazal','מזל טוב','MAZAL TOV'),
 {...p(23,'machpela','מערת המכפלה','Cave of the Patriarchs','red',220,[18,90,250,700,875,1050],150),fact:{he:'במערת המכפלה קבורים אברהם ושרה, יצחק ורבקה, יעקב ולאה.',en:'Avraham and Sarah, Yitzchak and Rivka, Yaakov and Leah are buried in the Cave of Machpela.'}},
 {...p(24,'rachels-tomb','קבר רחל','Rachel\'s Tomb','red',240,[20,100,300,750,925,1100],150),fact:{he:'רחל אמנו נקברה "בדרך אפרתה, היא בית לחם", כמו שכתוב בתורה.',en:'Rachel Imenu was buried "on the road to Efrat, which is Beit Lechem," as the Torah says.'}},
 {...s(25,'tel-aviv-rail','רכבת תל אביב','Tel Aviv Railway'),fact:{he:'הרכבת הראשונה בארץ, יפו–ירושלים, נפתחה ב־1892.',en:'The first railway in the land, Jaffa–Jerusalem, opened in 1892.'}},
 {...p(26,'masada','מצדה','Masada','yellow',260,[22,110,330,800,975,1150],150),fact:{he:'מצדה היא מבצר שבנה הורדוס על צוק מעל ים המלח.',en:'Masada is a fortress Herod built on a cliff above the Dead Sea.'}},
 {...p(27,'ein-gedi','עין גדי','Ein Gedi','yellow',260,[22,110,330,800,975,1150],150),fact:{he:'בעין גדי הסתתר דוד מפני שאול המלך.',en:'David hid from King Shaul at Ein Gedi.'}},
 {...u(28,'electric','חברת החשמל','Electric Company'),fact:{he:'תחנת הכוח הראשונה בארץ נבנתה בתל אביב ב־1923.',en:'The first power station in the land was built in Tel Aviv in 1923.'}},
 {...p(29,'dead-sea','ים המלח','Dead Sea','yellow',280,[24,120,360,850,1025,1200],150),fact:{he:'חוף ים המלח הוא המקום הנמוך ביותר ביבשה בעולם, כ־430 מטר מתחת לפני הים.',en:'The Dead Sea shore is the lowest place on land on Earth, about 430 metres below sea level.'}},
 x(30,'go-jail','go-jail','נכנסת לפקק!','GO TO TRAFFIC'),
 {...p(31,'old-city','העיר העתיקה','Jerusalem Old City','green',300,[26,130,390,900,1100,1275],200),fact:{he:'העיר העתיקה של ירושלים מחולקת לארבעה רבעים.',en:'Jerusalem\'s Old City is divided into four quarters.'}},
 {...p(32,'mount-olives','הר הזיתים','Mount of Olives','green',300,[26,130,390,900,1100,1275],200),fact:{he:'בהר הזיתים נמצא בית הקברות היהודי העתיק ביותר שעדיין פעיל.',en:'The Mount of Olives has the oldest Jewish cemetery still in use.'}},
 x(33,'good-3','good','מעשה טוב','GOOD DEEDS'),
 {...p(34,'city-david','עיר דוד','City of David','green',320,[28,150,450,1000,1200,1400],200),fact:{he:'עיר דוד היא החלק העתיק ביותר של ירושלים, שם קבע דוד המלך את בירתו.',en:'The City of David is the oldest part of Jerusalem, where King David made his capital.'}},
 {...s(35,'jerusalem-rail','רכבת ירושלים','Jerusalem Railway'),fact:{he:'הרכבת המהירה מתל אביב מגיעה לירושלים בתוך כחצי שעה.',en:'The fast train from Tel Aviv reaches Jerusalem in about half an hour.'}},
 x(36,'mazal-3','mazal','מזל טוב','MAZAL TOV'),
 {...p(37,'western-wall','הכותל המערבי','Western Wall','blue',350,[35,175,500,1100,1300,1500],200),fact:{he:'הכותל הוא חלק מהחומה שבנה הורדוס סביב הר הבית.',en:'The Kotel is part of the wall Herod built around the Temple Mount.'}},
 {...x(38,'simcha','simcha','שמחה!','SIMCHA!',{gift:10,subtitle:{he:'כולם רוקדים — קבל 10 מכל שחקן',en:'Everyone dances — collect 10 from each player'}}),fact:{he:'"מצווה גדולה להיות בשמחה תמיד" (רבי נחמן מברסלב).',en:'"It is a great mitzvah to always be happy" (Rebbe Nachman of Breslov).'}},
 {...p(39,'jerusalem','ירושלים','Jerusalem','blue',400,[50,200,600,1400,1700,2000],200),fact:{he:'יהודים בכל העולם מתפללים כשפניהם לכיוון ירושלים.',en:'Jews all over the world face Jerusalem when they pray.'}},
];

export const groupColors:Record<string,string>={brown:'#8b5e3c',lightblue:'#73c7e8',pink:'#d568a5',orange:'#e9923b',red:'#d94a45',yellow:'#e8c949',green:'#3f8b59',blue:'#315a9b'};
