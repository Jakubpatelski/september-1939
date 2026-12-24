// The story that links the battles: chapters, and one letter before each battle, on the Polish side.
// The family is invented: Janek, who fights in the west, his sister Zosia, who stays in Warsaw, and their brother Staszek, who is sent to the east.
export const CHAPTERS = [
  { id: 'september', name: 'September 1939', dates: '1939', text: 'Germany invades. Three members of one family are in three different places when the war begins.' },
  { id: 'abroad', name: 'Far from home', dates: '1940 to 1941', text: 'Poland is occupied, but its army is not gone. It gathers again in France, and fights on in the snow of Norway and in the sand of Libya.' },
  { id: 'cassino', name: 'The road back', dates: '1944', text: 'After years in foreign armies and foreign camps, Polish soldiers fight their way home through Italy.' },
  { id: 'rising', name: 'The Warsaw Uprising', dates: '1944', text: 'The city that was occupied for five years takes up arms.' },
];

// chapter, and where it is on the map of Europe: [latitude, longitude].
export const PLACES = {
  mokra: { chapter: 'september', at: [50.98, 18.94] }, westerplatte: { chapter: 'september', at: [54.41, 18.67] }, warsaw: { chapter: 'september', at: [52.22, 20.98] }, wizna: { chapter: 'september', at: [53.19, 22.38] },
  ankenes: { chapter: 'abroad', at: [68.42, 17.37] }, tobruk: { chapter: 'abroad', at: [32.0, 23.8] },
  cassino: { chapter: 'cassino', at: [41.49, 13.81] }, rising: { chapter: 'rising', at: [52.22, 20.98] },
};

export const LETTERS = {
  mokra: { from: 'Janek to his sister Zosia', date: '31 August 1939', paragraphs: [
    'Dear Zosia, we have been lying in the woods near Mokra for two days. The horses are restless. Nobody says the word, but everyone has written home tonight, so I am writing too.',
    'Tell Mother that I have enough socks. Tell Staszek, if he writes, that the engineers have the easy life and the cavalry has the good songs.',
    'If it starts, I will be somewhere on the road between the border and you. That is a good place to stand.' ] },
  westerplatte: { from: 'Zosia, from her diary', date: '1 September 1939', paragraphs: [
    'It has started. The sirens went at six. Father turned the radio up so that the whole staircase could listen.',
    'They spoke about a small garrison by the sea near Danzig, a depot called Westerplatte. A battleship is firing at it from across the canal, and it has not given up.',
    'Nobody on our staircase had ever heard of it. Now everyone waits for the next news as if we had a brother there.' ] },
  warsaw: { from: 'Zosia to her brother Janek', date: '8 September 1939', paragraphs: [
    'Janek, I do not know where to send this. They say your brigade has fought its way back towards Warsaw. The Germans were faster.',
    'We have built a barricade across Opaczewska. The tram drivers gave two trams, and the Nowaks from the second floor gave their piano. I carried paving stones until I could not feel my hands.',
    'The soldiers told us to go home. This is our home, I said. So we are staying in the cellar next door.' ] },
  wizna: { from: 'Staszek to his sister Zosia', date: '6 September 1939', paragraphs: [
    'Zosia, the engineers do not have the easy life. We are pouring concrete day and night by the river Narew, and half of the bunkers have no doors yet.',
    'Our captain is called Raginis. He is thirty-one and he looks as if he has not slept since August. He has told us that he is not leaving this hill, and he did not say it loudly.',
    'I counted us this morning. It did not take long. If this letter reaches you, plant something in the window for me.' ] },
  ankenes: { from: 'Janek to Zosia, never sent', date: '27 May 1940', paragraphs: [
    'Dear Zosia, I will write to you as if letters could get through. In the winter I walked over the mountains to Hungary with two others. A train took us to France, and there I got a French coat, a French helmet and an eagle for it.',
    'They promised to send us to Finland. Now I am in Norway, so far north that the sun does not go down. At midnight you can read a newspaper. There are birches here, but they are no taller than I am.',
    'Across the water lies a town called Narvik. The Germans are in it, and on the hill in front of us. Tonight we go. It is the first time since September that we are the ones who attack.' ] },
  tobruk: { from: 'Janek to Zosia, never sent', date: '9 December 1941', paragraphs: [
    'Dear Zosia, France fell while we were on the ships back from Norway. I ran again: over the sea, and in the end to a brigade of our own in Palestine. Now I am in Libya, in a town called Tobruk, and I have sand in my bread.',
    'We have been shut in here since August. By day nobody can lift his head, so we live at night, like owls. The Australians left us their holes, their flies and a song about a sheep.',
    'Opposite us is a hill that hardly deserves the word. It is called Medauar. We have looked at it for a hundred days. Tonight we are going to see what it looks like from the top.' ] },
  cassino: { from: 'Janek to Zosia, never sent', date: '10 May 1944', paragraphs: [
    'Dear Zosia, five years, and I still write to you as if there were a post office. After September I walked to Hungary. Then France, Norway, Africa. I have worn four uniforms and every one had an eagle on it.',
    'Here I met men who had come out of the camps in Siberia. I ask each of them about Staszek. One thinks he saw him in 1941, by a river, cutting trees. Alive, he said. I made him say it twice.',
    'Tomorrow night we go up the mountain. On top there is a ruined abbey, and poppies are growing all the way to it. The road to you leads over it, so I am going.' ] },
  rising: { from: 'Zosia to Janek, never sent', date: '1 August 1944', paragraphs: [
    'Janek, the radio said Monte Cassino, and that a Polish flag was on it. I sat in the kitchen and laughed until the neighbours knocked. I know you were there. Please have been there, and please have come down again.',
    'You never knew this: I have been a soldier since 1942. I have carried messages in my shoes and pistols under potatoes. Today at five o\'clock I stop hiding.',
    'We start from the corner where the barricade was. Do you remember? I still know every yard and every hole in every fence. This time we are the ones who are coming.' ] },
};
