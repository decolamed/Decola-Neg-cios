/** Relevo real em volta de Campo Formoso, em metros acima da rua mais perto. Fonte: SRTM 30 m (NASA/USGS, domínio público), 31/12/2026.
 * Grade de 90 m a partir de -3240,-3330; cada letra vale 4 m e "~" repete. As ruas da cidade ficam planas. */
const D = `(~z
()*~0+,--../~...-,,,+++,---,,+++,--,~-+~,,---,,++**))**++,./0//.---,(
(),,-~,../134568999::9875542~,3443110011221112~,34565310/.-,,-.0148;==<;987-(
(*++,,...///013457:<=>>?>=;976543~,211/../001247889:::8420/.,,-/025:>ACEFFDA9.(
(*+))+-...-,,-///27;<<>@@?<98752001110/-**+-..049:::;;;72//.,++,/014:@BCFIIHD;/(
(**))*-..-,++,...06;<<>@A@=987510/0~,/,))*,-..49::;;<;81//.,++,/113:ABBFIJJF</(
(+,))*-..-,+++-..06;<<=@A@=987510//000/+))),--.39:::;;;71/..,++,/113:@BBEIJIF</(
(+-+*+,--,+~,-./059:;<??><9875200/~,-+*)*,-.048999::951/.-,++,/124:?ABDGIHF=/(
(+..,+**))((()+-.024679;<;:9865310/.-,+~,,./02478876541/-,,+++-/1358;=?ACDEE>0(
(+./-,(~0),../0124799987654210-*))+,-.0234577762/.-,+*~,+,/24579:;=?@AD?1(
(+./.,(~1-.~.278~,7764320,(((*-..0345578850,,,*)))***+/3456889:=>?CA1(
(+./.-(~1-.~.1798877764221+((()-..034457886.+++*)~-**/4456888:=>>DB2(
(+./.-(~1-.~.168877765321/+(((),--/23446775.,++*)~-*+/3456888:=>?FC2(
(+/0/-)(~0+,,,--.04665554310/-)(~,**+-01234553/,++*)~-*+/2456889;>@CHC2(
(+021/-*(~1)*+,,.01100/.-+*(~2*++,/1221.,+*)(~,))+.145789;=@CFJD2(
(,25430-,*(~1)**+,-,,+*(~:*/000-+**(~/)-24679:;=BEGLF3(
(,35551.-,(~2))*+,++)(~;)-010-***(~0,35679:;=BFGJF3(
(,36652.--(~2*)*+,++)(~;)-010-***(~0,3667::;=CFFIE3(
(,46652/.-)(~1)**+~,)(~;),/00-+**(~/)-3668:;<>DFGJE3(
(-587530.,)(~1))*~-(~=)-..,**)(~-)*,/468:=>?CHJLOI4(
(-6:86420-*(~3)~,(~?*+*)(~.)+-.0369;>BDFKPSUZQ7(
(.7;:7532/+)(~M))(~/)+./0279:=BFGJRXZ]cW9(
(.7;;84430+))(~K)**(~.)),/0038:;=DGHKTZ[^g[:(
(-6;;84440+*)(~2)(~@***(~-))),/0039:;>EHHKU[]_h[:(
(-6;:85430,**(~1)))(~?***(~,))*+-0125:<=AGIJOW]^bi[:(
(-5:86431/-,+)(~P)*,-.1358;@BEJORTY_dfil[:(
(,4764200/..-,*)(~N*,0236:<?CJORV]dfhloqqq^;(
(,3763/..//0/.,++)(~L).3569>@BGRWY^hnpqtwxvta;(
(,3763/../000/,,,*(~L)/566:@ABHUYZ_lrssvyzxua;(
(,3763/../000/,,,*(~L)/567;@ABIUYZ_lrssvyzxua;(
(,3652/...///.,,+)(~J)*,1579=ACFLUY[bkprsvwwus_;(
(,2420.-,~,++***)(~I*-/259;>BFJNSWZ]bhmpqrqpmlZ:(
(+/0/-,*)(~Q)-369;=ACFMUZ]][]_elopnieccS7(
(*..-,*(~T,6;<=@DEGP]cca[Z[blqrne][[O5(
(*---,*(~T,7<==AEEFPaeeb[YZamssocZYZM5(
(*---,*(~S)/7<=>AEEGQ_dda[ZZalrrncZZZM5(
(*-.--+)(~R*19=>@CFGJQZ_a_][]ahmmib[ZZM5(
(*.//.-,+*)(~-))(~H-6=ACEHKLNQUWYZ[]]_acca[YYYM5(
(*/110//.-+)~,***)(~E,-3<CFHIMQRQQPPRW[]][YXWWVUVXN6(
(+/221000/,)))*+++)(~C)*157<FHHJPTTSPMMOU]_^ZVTTTSRSWO6(
(+02221000,)))*+++)(~B)+.567?IIHJQTUTPMLNU^__ZUTTSRRRVN6(
(+02221100-*)*+~,*(~B*-077:HONKLPSTSPNMOU]_^ZVTTSRRRTL5(
(+14443211/-,,---,+)(~@*-06<CKSSSQOOPQQPPQSW[]]YVUTRQ~,H3(
(,4887665421~.0/-+)(~?*,3=ISVVSQOLHILRVWXZ[[[YWVTQNMLKA0(
(-5;;:9887555456652-)()(~@*0@UWUPNNG@AGT]^^]][[YXWUPKIHE;.(
(-6==<:998656667762+(~D)<TXTNNLB<<DVaba^]][YXWVPIHGC8-(
(-7==<:9986~-7773,(~D+>QVRMMK@;<CWbba^]][YXWVPIHGB7-(
(-7==;:9986~-7763/*(~B*8GNSQNMI@=>FU_a_]][ZYWWUPIGE@7-(
(-6;;:98876656~,53/*)(~@-5EKMOOMJFBACIRY[[ZZYXWVUSOJGD?6,(
(-5988765~/4431,(~A,4?FGEDECAACEILPTV~,UTTSRQOKHD>4+(
(-58766433444543221,(~@)1;>?<:;===>BHLMORTTTSRQ~,POLIGA3+(
(-57665433344543221,)(~?,:??=988:<<=AJMMNRTTSRQ~,PPPMKKG5+(
(-576653~,44543221-)(~>*4?@@<988:<<=AJMMNRTTSQ~.PPMKKH:,(
(-4766543~,4432110+(~>)-7=?>;999:<=>BHKLMPRRRQPPPQQQPNKJG;-(
(,4776532221110..-,)(~=),0478987789<=>@CEFHKMN~,OPQRRQNJGE:-(
(,387753100/.-,*(~4)*+~,*)(~-*-./00123358;=>>=<=@DFHIJKLNRVWTNHDA8-(
(,38886200/-,+*(~5+,--///,)((()+,~./1127=??=978;ADEFHIJLTZ[XOEB@6,(
(,3899610//,++*(~4),--./00-(~,*-,,,+++.1116>@?=7669ADDEHIIKT]^ZODB@3*(
(,278851//.,++*(~4*,--.0//-)(((*,,,+~,-0126=??<8669ADDEHIIKT[]ZNDA=/)(
(+156630/.-,++*(~1))*-///1211/+((()*+*~-,.0149<=;978;@CEFIJKMSXXUKC>8-)(
(*-.//.,,++*~0,,,.12236789;<;852/+)(~2*+-03689:;=@CFJMOOOQRQLE?:4.)(
(~4)*,.//03447;==>@BBCFHGC=961*(~6)/6:<=?ACGNTUTQNMKF>:72-)(
(~5)-0113667;ABBCEFFGLNNI@<:5)(~7+7<==@AAFPXZWQMKJC:871+)(
(~5).1115677=BCCDFGGIMOOK@<;7)(~7)8==>@AADRZ[YQLKJB9872*((
(~5*/1136779>BCCEFFGHMNNJ@<:6)(~7)6<==@AAEQXZWPLKIA9862+)(
(~0)+,,-04579<=>@DEF~.GJKJGA<:5-(~7)289;>ACFNSTQMIGC=8641-)(
(()+-.013468:=?BEGJMOPPONMJGDCDDEDB?=;83/-,*(~4+/25;@CFHJIGD?<9520/0/+(
((,1357:;<@DFGKORTW^bb]XVTOFA??@@??>=<;87651/.-*(~2).9BEEDB@?;520.*().2,(
((-567;=>?DIJKOUWW]eihcZXXRE>=>~.==<;998510/-)(~2*9DFFC?>=81.-+(((.5.(
()/678;>>?EJJKPVWX]gjid[YXSD===>~-===;:996100.*(~38EGFB>>=7/--+(((/8/(
(*0679<>?AGJKMRVWX^ehgc[XWRF?>???>?>>=>=;:97310/+)(~1*7BEDA>=;6/.-+(()59/(
(+39;=ACDGLOPRUXYZ]_a_]XWUQKGEEDCB~,AAA@?>=:763/+)(~0)2;>>;9751.,,-.04=</(
(-8ACFIMPRUY]^^]][YVTRRS~.TRNKJIIIJJJIJIHEDB=50,(~1*1441.*)(((*/7>CGC2(
(.<GIKPVXZ^dggeb_^YPJIJOQRTY_a^VPONNPQ~,RRQOOMH:1.+(~1,//+(~/->IMNG3(
(.>JKLRY[[ahjjgbaaYLEEHNQRS[decYQOOPR~,TTTSRRRL:0/,(~1-//*(~/*AOQQH4(
(.>JKLSZ[[bikjgbaaYLEEGNQRT]dedYQOOQRSSSTTTSRSRL:0/-(~1,//)(~/*BPQQG3(
(/?KLNTZ[^bgiifa_^XNHGJPRSV]cdbYRPPQSSST~,SPPOI:1/,(~1)-,(~0.@MOOE2(
(0CORUZ_abcdeda]ZYVQNNRWYZ]bcc_YURRSTUUVVTROKIF?60.,(~;,4@HKKA0(
(1GKNPTVVTRQPOLIHI~,KOTVVUUUSPLIIIJKL~,JF@:861,**,--,**)(~3)+/5;??>;.(
(246789::87665322334457:::9998643345~/3/-,+*(((*+++***)(~2))+.000/--(
(~z`;
const X0 = -3240, Z0 = -3330, P = 90, val = (c: string) => { const k = c.charCodeAt(0); return k - 40 - (k > 96 ? 2 : k > 92 ? 1 : 0); };
export const GRADE: number[][] = D.split('\n').map(l => { const o: number[] = []; for (let i = 0; i < l.length; i++) { const v = val(l[i]) * 4; if (l[i + 1] === '~') { for (let k = val(l[i + 2]); k; k--) o.push(v); i += 2; } else o.push(v); } return o; });
export const REL = { x0: X0, z0: Z0, p: P };
/** Altura do chão no ponto, no mesmo triângulo em que o morro é desenhado. */
export function alt(x: number, z: number): number { const u = (x - X0) / P, v = (z - Z0) / P, i = Math.floor(u), j = Math.floor(v), a = GRADE[j], b = GRADE[j + 1]; if (!a || !b || i < 0 || i + 1 >= a.length) return 0; const f = u - i, g = v - j; return f + g < 1 ? a[i] + (a[i + 1] - a[i]) * f + (b[i] - a[i]) * g : b[i + 1] + (b[i] - b[i + 1]) * (1 - f) + (a[i + 1] - b[i + 1]) * (1 - g); }
