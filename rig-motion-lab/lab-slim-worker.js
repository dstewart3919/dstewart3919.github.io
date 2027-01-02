/* The slimmer: heavy AI meshes made light.
   Built by src/reduce/build_lab.cjs from src/reduce/*.mjs: change those, not this file. Contains meshoptimizer (MIT, Arseny Kapoulkine). */
(() => {
  // src/reduce/vendor/meshopt_decoder.mjs
  var MeshoptDecoder = (function() {
    var wasm_base = "b9H79Tebbbe8Fv9Gbb9Gvuuuuueu9Giuuub9Geueu9Giuuueuixkbeeeddddillviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbeY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVbdE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbiL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtblK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WboY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbrl79IV9Rbwq;X8:kdbk:kYi5ud9:du8Jjjjjbcjq9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaicefhxcj;abad9Uc;WFbGcjdadca0EhmaialfgPar9Rgoadfhsavaoadz:jjjjbgzceVhHcbhOdndninaeaO9nmeaPax9RaD6mdamaeaO9RaOamfgoae6EgAcsfglc9WGhCaAcethXaxaDfhiaOaeaoaeao6E9RhQalcl4cifcd4hLazcjdfaAfhKcbhYabaOad2fg8AhEaHh3incbh5dnawTmbaxaYcd4fRbbh5kcbh8Eazcjdfhqinaih8Fdndndndna5a8Ecet4ciGgoc9:fPdebdkaPa8F9RaA6mrazcjdfa8EaA2fa8FaAz:jjjjb8Aa8FaAfhixdkazcjdfa8EaA2fcbaAz:kjjjb8Aa8FhixekaPa8F9RaL6mva8FaLfhidnaCTmbaPai9RcK6mbaocdtc:q:G:cjbfcj:G:cjbawEhaczhrcbhlinargoc9Wfghaqfhrdndndndndndnaaa8Fahco4fRbbalcoG4ciGcdtfydbPDbedvivvvlvkar9cb83bwar9cb83bbxlkarcbaiRbdai8Xbb9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbaqaofgrcGfcbaicdfa8J9c8N1:NfghRbbag9cjjjjjw:dg8J9qE86bbarcVfcbaha8J9c8M1:NfghRbbag9cjjjjjl:dg8J9qE86bbarc7fcbaha8J9c8L1:NfghRbbag9cjjjjjd:dg8J9qE86bbarctfcbaha8J9c8K1:NfghRbbag9cjjjjje:dg8J9qE86bbarc91fcbaha8J9c8J1:NfghRbbag9cjjjj;ab:dg8J9qE86bbarc4fcbaha8J9cg1:NfghRbbag9cjjjja:dg8J9qE86bbarc93fcbaha8J9ch1:NfghRbbag9cjjjjz:dgg9qE86bbarc94fcbahag9ca1:NfghRbbai8Xbe9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:gg9cjjjjjz:dg8J9qE86bbarc95fcbaha8J9c8N1:NfgiRbbag9cjjjjjw:dg8J9qE86bbarc96fcbaia8J9c8M1:NfgiRbbag9cjjjjjl:dg8J9qE86bbarc97fcbaia8J9c8L1:NfgiRbbag9cjjjjjd:dg8J9qE86bbarc98fcbaia8J9c8K1:NfgiRbbag9cjjjjje:dg8J9qE86bbarc99fcbaia8J9c8J1:NfgiRbbag9cjjjj;ab:dg8J9qE86bbarc9:fcbaia8J9cg1:NfgiRbbag9cjjjja:dg8J9qE86bbarcufcbaia8J9ch1:NfgiRbbag9cjjjjz:dgg9qE86bbaiag9ca1:NfhixikaraiRblaiRbbghco4g8Ka8KciSg8KE86bbaqaofgrcGfaiclfa8Kfg8KRbbahcl4ciGg8La8LciSg8LE86bbarcVfa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc7fa8Ka8Lfg8KRbbahciGghahciSghE86bbarctfa8Kahfg8KRbbaiRbeghco4g8La8LciSg8LE86bbarc91fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc4fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc93fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc94fa8Kahfg8KRbbaiRbdghco4g8La8LciSg8LE86bbarc95fa8Ka8Lfg8KRbbahcl4ciGg8La8LciSg8LE86bbarc96fa8Ka8Lfg8KRbbahcd4ciGg8La8LciSg8LE86bbarc97fa8Ka8Lfg8KRbbahciGghahciSghE86bbarc98fa8KahfghRbbaiRbigico4g8Ka8KciSg8KE86bbarc99faha8KfghRbbaicl4ciGg8Ka8KciSg8KE86bbarc9:faha8KfghRbbaicd4ciGg8Ka8KciSg8KE86bbarcufaha8KfgrRbbaiciGgiaiciSgiE86bbaraifhixdkaraiRbwaiRbbghcl4g8Ka8KcsSg8KE86bbaqaofgrcGfaicwfa8Kfg8KRbbahcsGghahcsSghE86bbarcVfa8KahfghRbbaiRbeg8Kcl4g8La8LcsSg8LE86bbarc7faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarctfaha8KfghRbbaiRbdg8Kcl4g8La8LcsSg8LE86bbarc91faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc4faha8KfghRbbaiRbig8Kcl4g8La8LcsSg8LE86bbarc93faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc94faha8KfghRbbaiRblg8Kcl4g8La8LcsSg8LE86bbarc95faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc96faha8KfghRbbaiRbvg8Kcl4g8La8LcsSg8LE86bbarc97faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc98faha8KfghRbbaiRbog8Kcl4g8La8LcsSg8LE86bbarc99faha8LfghRbba8KcsGg8Ka8KcsSg8KE86bbarc9:faha8KfghRbbaiRbrgicl4g8Ka8KcsSg8KE86bbarcufaha8KfgrRbbaicsGgiaicsSgiE86bbaraifhixekarai8Pbw83bwarai8Pbb83bbaiczfhikdnaoaC9pmbalcdfhlaoczfhraPai9RcL0mekkaoaC6moaimexokaCmva8FTmvkaqaAfhqa8Ecefg8Ecl9hmbkdndndndnawTmbasaYcd4fRbbgociGPlbedrbkaATmdazaYfh8Fazcjdfhhcbh8EaEhaina8FRbbhraahocbhlinaoahalfRbbgqce4cbaqceG9R7arfgr86bbaoadfhoaAalcefgl9hmbkaacefhaa8Fcefh8FahaAfhha8Ecefg8Ecl9hmbxikkaATmeazaYfhaazcjdfhhcbhoceh8EaKh8FinaEaofhlaa8Vbbhrcbhoinala8FaofRbbcwtahaofRbbgqVc;:FiGce4cbaqceG9R7arfgr87bbaladfhlaQaocefgofmbka8FaXfh8FcdhoaacdfhaahaXfhha8EceGhlcbh8EalmbxdkkaATmbaocl4h8EazaYfRbbhqcwhoa3hlinalRbbaotaqVhqalcefhlaocwfgoca9hmbkcbhhaEh8FaKhainazcjdfahfRbbhrcwhoaahlinalRbbaotarVhralaAfhlaocwfgoca9hmbkara8E94aq7hqcbhoa8Fhlinalaqao486bbalcefhlaocwfgoca9hmbka8Fadfh8FaacefhaahcefghaA9hmbkkaEclfhEa3clfh3aYclfgYad6mbkaza8AaAcufad2fadz:jjjjb8AaAaOfhOaihxaimbkc9:hoxdkcbc99aPax9RakSEhoxekc9:hokavcjqf8Kjjjjbaok:bsesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecjez:kjjjb8Aav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk:Lvoeue99dud99eud99dndnadcl9hmbaeTmeindndnabcdfgd8Sbb:Yab8Sbbgi:Ygl:l:tabcefgv8Sbbgo:Ygr:l:tgwJbb;:9cawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai86bbdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad86bbdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad86bbabclfhbaecufgembxdkkaeTmbindndnabclfgd8Ueb:Yab8Uebgi:Ygl:l:tabcdfgv8Uebgo:Ygr:l:tgwJb;:FSawawNJbbbbawawJbbbb9GgDEgq:mgkaqaicb9iEalMgwawNakaqaocb9iEarMgqaqNMM:r:vglNJbbbZJbbb:;aDEMgr:lJbbb9p9DTmbar:Ohixekcjjjj94hikadai87ebdndnaqalNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkavad87ebdndnawalNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohdxekcjjjj94hdkabad87ebabcwfhbaecufgembkkk:4ioiue99dud99dud99dnaeTmbcbhiabhlindndnal8Uebgv:YgoJ:ji:1Salcof8UebgrciVgw:Y:vgDNJbbbZJbbb:;avcu9kEMgq:lJbbb9p9DTmbaq:Ohkxekcjjjj94hkkalclf8Uebhvalcdf8UebhxalarcefciGcetfak87ebdndnax:YgqaDNJbbbZJbbb:;axcu9kEMgm:lJbbb9p9DTmbam:Ohxxekcjjjj94hxkabaiarciGgkfcd7cetfax87ebdndnav:YgmaDNJbbbZJbbb:;avcu9kEMgP:lJbbb9p9DTmbaP:Ohvxekcjjjj94hvkalarcufciGcetfav87ebdndnawaw2:ZgPaPMaoaoN:taqaqN:tamamN:tgoJbbbbaoJbbbb9GE:raDNJbbbZMgD:lJbbb9p9DTmbaD:Ohrxekcjjjj94hrkalakcetfar87ebalcwfhlaiclfhiaecufgembkkk9mbdnadcd4ae2gdTmbinababydbgecwtcw91:Yaece91cjjj98Gcjjj;8if::NUdbabclfhbadcufgdmbkkk:Tvirud99eudndnadcl9hmbaeTmeindndnabRbbgiabcefgl8Sbbgvabcdfgo8Sbbgrf9R:YJbbuJabcifgwRbbgdce4adVgDcd4aDVgDcl4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax86bbdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao86bbdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai86bbdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad86bbabclfhbaecufgembxdkkaeTmbindndnab8Vebgiabcdfgl8Uebgvabclfgo8Uebgrf9R:YJbFu9habcofgw8Vebgdce4adVgDcd4aDVgDcl4aDVgDcw4aDVgD:Z:vgqNJbbbZMgk:lJbbb9p9DTmbak:Ohxxekcjjjj94hxkaoax87ebdndnaraif:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohoxekcjjjj94hokalao87ebdndnavaifar9R:YaqNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabai87ebdndnaDadcetGadceGV:ZaqNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkawad87ebabcwfhbaecufgembkkk9teiucbcbyd:K:G:cjbgeabcifc98GfgbBd:K:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabkk83dbcj:Gdk8Kbbbbdbbblbbbwbbbbbbbebbbdbbblbbbwbbbbc:K:Gdkl8W:qbb";
    var wasm_simd = "b9H79TebbbeKl9Gbb9Gvuuuuueu9Giuuub9Geueuixkbbebeeddddilve9Weeeviebeoweuecj:Gdkr;Neqo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8A9TW79O9V9Wt9F9KW9J9V9KW9wWVtW949c919M9MWVbdY9TW79O9V9Wt9F9KW9J9V9KW69U9KW949c919M9MWVblE9TW79O9V9Wt9F9KW9J9V9KW69U9KW949tWG91W9U9JWbvL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9p9JtboK9TW79O9V9Wt9F9KW9J9V9KWS9P2tWV9r919HtbrL9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVT949WbwY9TW79O9V9Wt9F9KW9J9V9KWS9P2tWVJ9V29VVbDl79IV9Rbqq:I9Dklbzik94evu8Jjjjjbcz9Rhbcbheincbhdcbhiinabcwfadfaicjuaead4ceGglE86bbaialfhiadcefgdcw9hmbkaeai86b:q:W:cjbaecitab8Piw83i:q:G:cjbaecefgecjd9hmbkk:SBlEud97dur978Jjjjjbcj;kb9Rgv8Kjjjjbc9:hodnalTmbcuhoaiRbbgrc;WeGc:Ge9hmbarcsGgwce0mbc9:hoalcufadcd4cbawEgDadfgrcKcaawEgqaraq0Egk6mbaialfgxar9RhodnadTgmmbavaoad;8qbbkaicefhPcj;abad9Uc;WFbGcjdadca0EhsdndndnadTmbaoadfhzcbhHinaeaH9nmdaxaP9RaD6miabaHad2fgOavcjdfasaeaH9RaHasfae6EgAaAcsfgoc9WGgCSEhXaPaDfhQaocl4cifcd4hLavcj;cbfaCcetfhKavcj;cbfaCci2fhYavcj;cbfaCfh8AcbhEaoc;ab6h3incbh5dnawTmbaPaEcd4fRbbh5kcbh8Eavcj;cbfh8Findndndndna5a8Ecet4ciGgoc9:fPdebdkaxaQ9RaC6mwdnaCTmbavcj;cbfa8EaC2faQaC;8qbbkaQaAfhQxdkaCTmeavcj;cbfa8EaC2fcbaC;8kbxekaxaQ9RaL6moaoclVcbawEhraQaLfhocbhidna3mbaxao9Rc;Gb6mbcbhlina8FalfhidndndndndndnaQalco4fRbbgqciGarfPDbedibledibkaipxbbbbbbbbbbbbbbbbpklbxlkaiaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiaopbbbpklbaoczfhoxekaiaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcd4ciGarfPDbedibledibkaiczfpxbbbbbbbbbbbbbbbbpklbxlkaiczfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaiczfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaiczfaopbbbpklbaoczfhoxekaiczfaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqcl4ciGarfPDbedibledibkaicafpxbbbbbbbbbbbbbbbbpklbxlkaicafaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaoclffa8JRb:q:W:cjbfhoxikaicafaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbagaocwffa8JRb:q:W:cjbfhoxdkaicafaopbbbpklbaoczfhoxekaicafaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbagaocdffa8JRb:q:W:cjbfhokdndndndndndnaqco4arfPDbedibledibkaic8Wfpxbbbbbbbbbbbbbbbbpklbxlkaic8Wfaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaoclffaqRb:q:W:cjbfhoxikaic8Wfaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Ngicitpbi:q:G:cjbaiRb:q:W:cjbgipsaap5e9cjF;8;4;W;G;ab9:9cU1:Ngqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spklbaiaocwffaqRb:q:W:cjbfhoxdkaic8Wfaopbbbpklbaoczfhoxekaic8WfaopbbdaoRbbgicitpbi:q:G:cjbaiRb:q:W:cjbgipsaoRbegqcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpklbaiaocdffaqRb:q:W:cjbfhokalc;abfhialcjefaC0meaihlaxao9Rc;Fb0mbkkdnaiaC9pmbaici4hlinaxao9RcK6mwa8FaifhqdndndndndndnaQaico4fRbbalcoG4ciGarfPDbedibledibkaqpxbbbbbbbbbbbbbbbbpkbbxlkaqaopbblaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLgacdp:meaapmbzeHdOiAlCvXoQrLpxiiiiiiiiiiiiiiiip9oghpxiiiiiiiiiiiiiiiip8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaoclffa8JRb:q:W:cjbfhoxikaqaopbbwaopbbbgaclp:meaapmbzeHdOiAlCvXoQrLpxssssssssssssssssp9oghpxssssssssssssssssp8Jgap5b9cjF;8;4;W;G;ab9:9cU1:Nggcitpbi:q:G:cjbagRb:q:W:cjbggpsaap5e9cjF;8;4;W;G;ab9:9cU1:Ng8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPahaap9spkbbagaocwffa8JRb:q:W:cjbfhoxdkaqaopbbbpkbbaoczfhoxekaqaopbbdaoRbbggcitpbi:q:G:cjbagRb:q:W:cjbggpsaoRbeg8Jcitpbi:q:G:cjbp9UpmbedilvorzHOACXQLpPpkbbagaocdffa8JRb:q:W:cjbfhokalcdfhlaiczfgiaC6mbkkaohQaoTmoka8FaCfh8Fa8Ecefg8Ecl9hmbkdndndndnawTmbazaEcd4fRbbglciGPlbedwbkaCTmdaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep9Taapxeeeeeeeeeeeeeeeeghp9op9Hp9rgaa8Kp9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep9Taaahp9op9Hp9rgap9Ug8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp9Ug8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp9Ug8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep9Taaahp9op9Hp9rgap9Ughp9Abbbaladfglahaaaapmlvorlvorlvorlvorp9Ughp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp9Ughp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp9Ug8Kp9AbbbaladfhlaoczfgoaC6mbxikkaCTmeaXaEfhlavaEfpbdbh8Kcbhoinalavcj;cbfaofpblbg8La8Aaofpblbg8MpmbzeHdOiAlCvXoQrLg8NaKaofpblbgyaYaofpblbg8PpmbzeHdOiAlCvXoQrLgIpmbezHdiOAlvCXorQLgacep:neaapxebebebebebebebebghp9op:bep9rgaa8Kp:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8NaIpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwKDYq8AkEx3m5P8Es8Fg8Laya8PpmwKDYq8AkEx3m5P8Es8Fg8MpmbezHdiOAlvCXorQLgacep:neaaahp9op:bep9rgap:oeg8Kp9Abbbaladfgla8Kaaaapmlvorlvorlvorlvorp:oeg8Kp9Abbbaladfgla8KaaaapmwDqkwDqkwDqkwDqkp:oeg8Kp9Abbbaladfgla8KaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9Abbbaladfgla8Ka8La8MpmwDKYqk8AExm35Ps8E8Fgacep:neaaahp9op:bep9rgap:oeghp9Abbbaladfglahaaaapmlvorlvorlvorlvorp:oeghp9AbbbaladfglahaaaapmwDqkwDqkwDqkwDqkp:oeghp9AbbbaladfglahaaaapmxmPsxmPsxmPsxmPsp:oeg8Kp9AbbbaladfhlaoczfgoaC6mbxdkkaCTmbaXaEfhrcbhocbalcl4gl9Rc8FGhiavaEfpbdbhhinaravcj;cbfaofpblbg8Ka8Aaofpblbg8LpmbzeHdOiAlCvXoQrLg8MaKaofpblbg8NaYaofpblbgypmbzeHdOiAlCvXoQrLg8PpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgaahp9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ma8PpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwKDYq8AkEx3m5P8Es8Fg8Ka8NaypmwKDYq8AkEx3m5P8Es8Fg8LpmbezHdiOAlvCXorQLgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9Abbbaradfgraha8Ka8LpmwDKYqk8AExm35Ps8E8Fgaaip:Reaaalp:Tep9qgap9rghp9Abbbaradfgrahaaaapmlvorlvorlvorlvorp9rghp9AbbbaradfgrahaaaapmwDqkwDqkwDqkwDqkp9rghp9AbbbaradfgrahaaaapmxmPsxmPsxmPsxmPsp9rghp9AbbbaradfhraoczfgoaC6mbkkaEclfgEad6mbkdnaXavcjdf9hmbaAad2goTmbaOavcjdfao;8qbbkdnammbavaXaAcufad2fad;8qbbkaAaHfhHc9:hoaQhPaQmbxlkkaeTmbaDalfhrcbhocuhlinaralaD9RglfaD6mdasaeao9Raoasfae6Eaofgoae6mbkaial9RhPkcbc99axaP9RakSEhoxekc9:hokavcj;kbf8Kjjjjbaokwbz:bjjjbkpPesu8Jjjjjbc;ae9Rgv8Kjjjjbc9:hodnalaeci9UgrcHf6mbcuhoaiRbbgwc;WeGc;Ge9hmbawcsGgwce0mbavc;abfcFecje;8kbav9cu83iUav9cu83i8Wav9cu83iyav9cu83iaav9cu83iKav9cu83izav9cu83iwav9cu83ibaialfc9WfhDaicefgiarfhqdndnaeci9pmbaqhexekcmcsawceSEhkcbhxcbhmaqhecbhlcbhoindndnaiRbbgrc;Ve0mbavc;abfaoarcu7gPcl4fcsGcitfgwydlhsawydbhzdndnarcsGgwak9pmbavalaPfcsGcdtfydbaxawEhraxawTgHfhxxekdnaeaD9nmbc9:hoxokdndnawcsSmbcehHamawcetfcWfhrxekaecefhrae8SbbgwcFeGhPdndnawcu9mmbarhexekaecvfheaPcFbGhPcrhwdninar8SbbgHcFbGawtaPVhPaHcu9kmearcefhrawcrfgwc8J9hmbxdkkarcefhekcehHaPce4cbaPceG9R7amfhrkarhmkavc;abfaocitfgwarBdbawasBdlavalcdtfarBdbavc;abfaocefcsGcitfgwazBdbawarBdlaocdfhoaHalfhldnadcd9hmbabar87elabas87edabaz87ebabcofhbxdkabarBdwabasBdlabazBdbabcxfhbxekdnarcpe0mbavalaDarcsGfRbbgwcl4gP9RcsGcdtfydbaxcefgsaPEhravalaw9RcsGcdtfydbasaPTgzfgsawcsGgPEhwaPThPdndnadcd9hmbabaw87elabar87edabax87ebcohHxekabawBdwabarBdlabaxBdbcxhHkavalcdtfaxBdbavc;abfaocitfgOarBdbaOaxBdlavalcefglcsGcdtfarBdbavc;abfaocefcsGcitfgOawBdbaOarBdlavalazfglcsGcdtfawBdbavc;abfaocdfcsGcitfgraxBdbarawBdlaocifhoabaHfhbalaPfhlasaPfhxxekdnaeaD9nmbc9:hoxlkaxcbaeRbbgwEgHarc;:eSgrfhsawcsGhOdndnawcl4gAmbascefhzxekashzavalaA9RcsGcdtfydbhskdndnaOmbazcefhxxekazhxavalaw9RcsGcdtfydbhzkdndnarTmbaecefhrxekaecdfhrae8SbegPcFeGhwdnaPcu9kmbaecofhHawcFbGhwcrhedninar8SbbgPcFbGaetawVhwaPcu9kmearcefhraecrfgec8J9hmbkaHhrxekarcefhrkawce4cbawceG9R7amfgmhHkdndnaAcsSmbarhwxekarcefhwar8SbbgecFeGhPdnaecu9kmbarcvfhsaPcFbGhPcrhedninaw8SbbgrcFbGaetaPVhParcu9kmeawcefhwaecrfgec8J9hmbkashwxekawcefhwkaPce4cbaPceG9R7amfgmhskdndnaOcsSmbawhexekawcefheaw8SbbgrcFeGhPdnarcu9kmbawcvfhzaPcFbGhPcrhrdninae8SbbgwcFbGartaPVhPawcu9kmeaecefhearcrfgrc8J9hmbkazhexekaecefhekaPce4cbaPceG9R7amfgmhzkdndnadcd9hmbabaz87elabas87edabaH87ebcohrxekabazBdwabasBdlabaHBdbcxhrkavc;abfaocitfgwasBdbawaHBdlavalcdtfaHBdbavc;abfaocefcsGcitfgwazBdbawasBdlavalcefglcsGcdtfasBdbavc;abfaocdfcsGcitfgwaHBdbawazBdlavalaATaAcsSVfglcsGcdtfazBdbalaOTaOcsSVfhlaocifhoabarfhbkaocsGhoalcsGhlaicefgiaq6mbkkcbc99aeaDSEhokavc;aef8Kjjjjbaok:clevu8Jjjjjbcz9Rhvdnalaecvf9pmbc9:skdnaiRbbc;:eGc;qeSmbcuskav9cb83iwaicefhoaialfc98fhrdnaeTmbdnadcdSmbcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcdtfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgiBdbalaiBdbawcefgwae9hmbxdkkcbhwindnaoar6mbc9:skaocefhlao8SbbgicFeGhddndnaicu9mmbalhoxekaocvfhoadcFbGhdcrhidninal8SbbgDcFbGaitadVhdaDcu9kmealcefhlaicrfgic8J9hmbxdkkalcefhokabawcetfadc8Etc8F91adcd47avcwfadceGcdtVglydbfgi87ebalaiBdbawcefgwae9hmbkkcbc99aoarSEk;Toio97eue97aec98Ghedndnadcl9hmbaeTmecbhdinababpbbbgicKp:RecKp:Sep;6eglaicwp:RecKp:Sep;6ealp;Geaiczp:RecKp:Sep;6egvp;Gep;Kep;Legopxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgwp9op9rp;Keglpxbb;:9cbb;:9cbb;:9cbb;:9calalp;Meaoaop;Meavaravawp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFbbbFbbbFbbbFbbbp9oaipxbbbFbbbFbbbFbbbFp9op9qalavp;Mearp;Kecwp:RepxbFbbbFbbbFbbbFbbp9op9qaoavp;Mearp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgDaDpbbbgipxbbbbbbFFbbbbbbFFgwp9oabpbbbgoaipmbediwDqkzHOAKY8AEgvczp:Reczp:Sep;6eglaoaipmlvorxmPsCXQL358E8FpxFubbFubbFubbFubbp9op;6eavczp:Sep;6egvp;Gealp;Gep;Kep;Legipxbbbbbbbbbbbbbbbbp:2egralpxbbbjbbbjbbbjbbbjgqp9op9rp;Keglpxb;:FSb;:FSb;:FSb;:FSalalp;Meaiaip;Meavaravaqp9op9rp;Keglalp;Mep;Kep;Kep;Jep;Negvp;Mepxbbn0bbn0bbn0bbn0grp;KepxFFbbFFbbFFbbFFbbp9oaiavp;Mearp;Keczp:Rep9qgialavp;Mearp;KepxFFbbFFbbFFbbFFbbp9oglpmwDKYqk8AExm35Ps8E8Fp9qpkbbabaoawp9oaialpmbezHdiOAlvCXorQLp9qpkbbabcafhbadclfgdae6mbkkk;2ileue97euo97dnaec98GgiTmbcbheinabcKfpx:ji:1S:ji:1S:ji:1S:ji:1SabpbbbglabczfgvpbbbgopmlvorxmPsCXQL358E8Fgrczp:Segwpxibbbibbbibbbibbbp9qp;6egDp;NegqaDaDp;MegDaDp;KealaopmbediwDqkzHOAKY8AEgDczp:Reczp:Sep;6eglalp;MeaDczp:Sep;6egoaop;Mearczp:Reczp:Sep;6egrarp;Mep;Kep;Kep;Lepxbbbbbbbbbbbbbbbbp:4ep;Jep;Mepxbbn0bbn0bbn0bbn0gDp;KepxFFbbFFbbFFbbFFbbgkp9oaqaop;MeaDp;Keczp:Rep9qgoaqalp;MeaDp;Keakp9oaqarp;MeaDp;Keczp:Rep9qgDpmwDKYqk8AExm35Ps8E8Fglp5eawclp:RegqpEi:T:j83ibavalp5baqpEd:T:j83ibabcwfaoaDpmbezHdiOAlvCXorQLgDp5eaqpEe:T:j83ibabaDp5baqpEb:T:j83ibabcafhbaeclfgeai6mbkkkuee97dnadcd4ae2c98GgeTmbcbhdinababpbbbgicwp:Recwp:Sep;6eaicep:SepxbbjFbbjFbbjFbbjFp9opxbbjZbbjZbbjZbbjZp:Uep;Mepkbbabczfhbadclfgdae6mbkkk:Sodw97euaec98Ghedndnadcl9hmbaeTmecbhdinabpxbbuJbbuJbbuJbbuJabpbbbgicKp:TeglaicYp:Tep9qgvcdp:Teavp9qgvclp:Teavp9qgop;6ep;Negvaicwp:RecKp:SegraipxFbbbFbbbFbbbFbbbgwp9ogDp:Uep;6ep;Mepxbbn0bbn0bbn0bbn0gqp;Kecwp:RepxbFbbbFbbbFbbbFbbp9oavaDarp:Xeaiczp:RecKp:Segip:Uep;6ep;Meaqp;Keawp9op9qavaDaraip:Uep:Xep;6ep;Meaqp;Keczp:RepxbbFbbbFbbbFbbbFbp9op9qavaoalcep:Rep9oalpxebbbebbbebbbebbbp9op9qp;6ep;Meaqp;KecKp:Rep9qpkbbabczfhbadclfgdae6mbxdkkaeTmbcbhdinabczfgkpxbFu9hbFu9hbFu9hbFu9habpbbbglakpbbbgrpmlvorxmPsCXQL358E8Fgvczp:TegqavcHp:Tep9qgicdp:Teaip9qgiclp:Teaip9qgicwp:Teaip9qgop;6ep;NegialarpmbediwDqkzHOAKY8AEgDpxFFbbFFbbFFbbFFbbglp9ograDczp:Segwp:Ueavczp:Reczp:SegDp:Xep;6ep;Mepxbbn0bbn0bbn0bbn0gvp;Kealp9oaiarawaDp:Uep:Xep;6ep;Meavp;Keczp:Rep9qgwaiaoaqcep:Rep9oaqpxebbbebbbebbbebbbp9op9qp;6ep;Meavp;Keczp:ReaiaDarp:Uep;6ep;Meavp;Kealp9op9qgipmwDKYqk8AExm35Ps8E8FpkbbabawaipmbezHdiOAlvCXorQLpkbbabcafhbadclfgdae6mbkkk9teiucbcbydj:G:cjbgeabcifc98GfgbBdj:G:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikkxebcj:Gdklz:zbb";
    var detector = new Uint8Array([
      0,
      97,
      115,
      109,
      1,
      0,
      0,
      0,
      1,
      4,
      1,
      96,
      0,
      0,
      3,
      3,
      2,
      0,
      0,
      5,
      3,
      1,
      0,
      1,
      12,
      1,
      0,
      10,
      22,
      2,
      12,
      0,
      65,
      0,
      65,
      0,
      65,
      0,
      252,
      10,
      0,
      0,
      11,
      7,
      0,
      65,
      0,
      253,
      15,
      26,
      11
    ]);
    var wasmpack = new Uint8Array([
      32,
      0,
      65,
      2,
      1,
      106,
      34,
      33,
      3,
      128,
      11,
      4,
      13,
      64,
      6,
      253,
      10,
      7,
      15,
      116,
      127,
      5,
      8,
      12,
      40,
      16,
      19,
      54,
      20,
      9,
      27,
      255,
      113,
      17,
      42,
      67,
      24,
      23,
      146,
      148,
      18,
      14,
      22,
      45,
      70,
      69,
      56,
      114,
      101,
      21,
      25,
      63,
      75,
      136,
      108,
      28,
      118,
      29,
      73,
      115
    ]);
    if (typeof WebAssembly !== "object") {
      return {
        supported: false
      };
    }
    var wasm = WebAssembly.validate(detector) ? unpack(wasm_simd) : unpack(wasm_base);
    var instance;
    var ready2 = WebAssembly.instantiate(wasm, {}).then(function(result) {
      instance = result.instance;
      instance.exports.__wasm_call_ctors();
    });
    function unpack(data) {
      var result = new Uint8Array(data.length);
      for (var i = 0; i < data.length; ++i) {
        var ch = data.charCodeAt(i);
        result[i] = ch > 96 ? ch - 97 : ch > 64 ? ch - 39 : ch + 4;
      }
      var write = 0;
      for (var i = 0; i < data.length; ++i) {
        result[write++] = result[i] < 60 ? wasmpack[result[i]] : (result[i] - 60) * 64 + result[++i];
      }
      return result.buffer.slice(0, write);
    }
    function decode(instance2, fun, target, count, size, source, filter) {
      var sbrk = instance2.exports.sbrk;
      var count4 = count + 3 & ~3;
      var tp = sbrk(count4 * size);
      var sp = sbrk(source.length);
      var heap = new Uint8Array(instance2.exports.memory.buffer);
      heap.set(source, sp);
      var res = fun(tp, count, size, sp, source.length);
      if (res == 0 && filter) {
        filter(tp, count4, size);
      }
      target.set(heap.subarray(tp, tp + count * size));
      sbrk(tp - sbrk(0));
      if (res != 0) {
        throw new Error("Malformed buffer data: " + res);
      }
    }
    var filters = {
      NONE: "",
      OCTAHEDRAL: "meshopt_decodeFilterOct",
      QUATERNION: "meshopt_decodeFilterQuat",
      EXPONENTIAL: "meshopt_decodeFilterExp",
      COLOR: "meshopt_decodeFilterColor"
    };
    var decoders = {
      ATTRIBUTES: "meshopt_decodeVertexBuffer",
      TRIANGLES: "meshopt_decodeIndexBuffer",
      INDICES: "meshopt_decodeIndexSequence"
    };
    var workers = [];
    var requestId = 0;
    function createWorker(url) {
      var worker = {
        object: new Worker(url),
        pending: 0,
        requests: {}
      };
      worker.object.onmessage = function(event) {
        var data = event.data;
        worker.pending -= data.count;
        worker.requests[data.id][data.action](data.value);
        delete worker.requests[data.id];
      };
      return worker;
    }
    function initWorkers(count) {
      var source = "self.ready = WebAssembly.instantiate(new Uint8Array([" + new Uint8Array(wasm) + "]), {}).then(function(result) { result.instance.exports.__wasm_call_ctors(); return result.instance; });self.onmessage = " + workerProcess.name + ";" + decode.toString() + workerProcess.toString();
      var blob = new Blob([source], { type: "text/javascript" });
      var url = URL.createObjectURL(blob);
      for (var i = workers.length; i < count; ++i) {
        workers[i] = createWorker(url);
      }
      for (var i = count; i < workers.length; ++i) {
        workers[i].object.postMessage({});
      }
      workers.length = count;
      URL.revokeObjectURL(url);
    }
    function decodeWorker(count, size, source, mode, filter) {
      var worker = workers[0];
      for (var i = 1; i < workers.length; ++i) {
        if (workers[i].pending < worker.pending) {
          worker = workers[i];
        }
      }
      return new Promise(function(resolve, reject) {
        var data = new Uint8Array(source);
        var id = ++requestId;
        worker.pending += count;
        worker.requests[id] = { resolve, reject };
        worker.object.postMessage({ id, count, size, source: data, mode, filter }, [data.buffer]);
      });
    }
    function workerProcess(event) {
      var data = event.data;
      self.ready.then(function(instance2) {
        if (!data.id) {
          return self.close();
        }
        try {
          var target = new Uint8Array(data.count * data.size);
          decode(instance2, instance2.exports[data.mode], target, data.count, data.size, data.source, instance2.exports[data.filter]);
          self.postMessage({ id: data.id, count: data.count, action: "resolve", value: target }, [target.buffer]);
        } catch (error) {
          self.postMessage({ id: data.id, count: data.count, action: "reject", value: error });
        }
      });
    }
    return {
      ready: ready2,
      supported: true,
      useWorkers: function(count) {
        initWorkers(count);
      },
      decodeVertexBuffer: function(target, count, size, source, filter) {
        decode(instance, instance.exports.meshopt_decodeVertexBuffer, target, count, size, source, instance.exports[filters[filter]]);
      },
      decodeIndexBuffer: function(target, count, size, source) {
        decode(instance, instance.exports.meshopt_decodeIndexBuffer, target, count, size, source);
      },
      decodeIndexSequence: function(target, count, size, source) {
        decode(instance, instance.exports.meshopt_decodeIndexSequence, target, count, size, source);
      },
      decodeGltfBuffer: function(target, count, size, source, mode, filter) {
        decode(instance, instance.exports[decoders[mode]], target, count, size, source, instance.exports[filters[filter]]);
      },
      decodeGltfBufferAsync: function(count, size, source, mode, filter) {
        if (workers.length > 0) {
          return decodeWorker(count, size, source, decoders[mode], filters[filter]);
        }
        return ready2.then(function() {
          var target = new Uint8Array(count * size);
          decode(instance, instance.exports[decoders[mode]], target, count, size, source, instance.exports[filters[filter]]);
          return target;
        });
      }
    };
  })();

  // src/reduce/glb.mjs
  var CT = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
  var NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
  var MX = { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 };
  var PACKED = ["EXT_meshopt_compression", "KHR_meshopt_compression"];
  var DRACO = "KHR_draco_mesh_compression";
  var Glb = class _Glb {
    /** @param b the file's bytes; @param env.draco async () => a Draco decoder module (only asked for when the file needs one) */
    static async open(b, env = {}) {
      b = b instanceof Uint8Array ? b : new Uint8Array(b);
      const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
      if (b.length < 20 || dv.getUint32(0, true) !== 1179937895) throw new Error("This is not a GLB file.");
      const n = dv.getUint32(12, true), J = JSON.parse(new TextDecoder().decode(b.subarray(20, 20 + n)));
      return _Glb.of(J, b.length > 28 + n ? b.subarray(28 + n) : new Uint8Array(0), env);
    }
    static async of(J, B, env = {}) {
      const g = new _Glb();
      g.J = J;
      g.B = B;
      g.set = /* @__PURE__ */ new Map();
      g.views = /* @__PURE__ */ new Map();
      g.packed = [];
      const known = /* @__PURE__ */ new Set([...PACKED, DRACO, "KHR_mesh_quantization", "KHR_texture_transform", "EXT_texture_webp"]), odd = (J.extensionsRequired || []).filter((e) => !known.has(e) && /compression|basisu|quant/i.test(e));
      if (odd.length) throw new Error(`This file needs ${odd[0]}, which can't be read here. Export it again without that option.`);
      if ((J.buffers || []).some((x, i) => x.uri && !x.uri.startsWith("data:") && !(x.extensions || {}).EXT_meshopt_compression)) throw new Error("The file keeps its data in separate files. Export it as one .glb.");
      for (let i = 0; i < (J.bufferViews || []).length; i++) {
        const v = J.bufferViews[i], x = PACKED.map((k) => (v.extensions || {})[k]).find(Boolean);
        if (!x) continue;
        await MeshoptDecoder.ready;
        const out = new Uint8Array(x.count * x.byteStride);
        MeshoptDecoder.decodeGltfBuffer(out, x.count, x.byteStride, g.B.subarray(x.byteOffset || 0, (x.byteOffset || 0) + x.byteLength), x.mode, x.filter);
        g.views.set(i, out);
        if (!g.packed.includes("meshopt")) g.packed.push("meshopt");
      }
      const dr = [];
      for (const m of J.meshes || []) for (const p of m.primitives) if ((p.extensions || {})[DRACO]) dr.push(p);
      if (dr.length) {
        if (!env.draco) throw new Error("This file uses Draco compression, which is not available here. Export it without compression.");
        const M = await env.draco();
        g.packed.push("draco");
        for (const p of dr) g.undraco(p, M);
      }
      for (const k of ["extensionsUsed", "extensionsRequired"]) if (J[k]) {
        J[k] = J[k].filter((e) => !PACKED.includes(e) && e !== DRACO);
        if (!J[k].length) delete J[k];
      }
      return g;
    }
    undraco(p, M) {
      const x = p.extensions[DRACO], v = this.J.bufferViews[x.bufferView], raw = this.B.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength), dec = new M.Decoder(), buf = new M.DecoderBuffer();
      buf.Init(new Int8Array(raw.buffer, raw.byteOffset, raw.length), raw.length);
      const mesh = new M.Mesh(), st = dec.DecodeBufferToMesh(buf, mesh);
      if (!st.ok()) throw new Error("The Draco data in this file is damaged: " + st.error_msg());
      const nF = mesh.num_faces(), nP = mesh.num_points(), heap = (size, f) => {
        const at = M._malloc(size);
        try {
          return f(at);
        } finally {
          M._free(at);
        }
      };
      const I = heap(nF * 12, (at) => {
        dec.GetTrianglesUInt32Array(mesh, nF * 12, at);
        return new Uint32Array(M.HEAPU8.buffer, at, nF * 3).slice();
      });
      if (p.indices === void 0) {
        this.J.accessors.push({ componentType: 5125, type: "SCALAR", count: I.length });
        p.indices = this.J.accessors.length - 1;
      }
      this.J.accessors[p.indices].componentType = 5125;
      this.J.accessors[p.indices].count = I.length;
      this.set.set(p.indices, I);
      for (const [name, id] of Object.entries(x.attributes)) {
        const ai = p.attributes[name], a = this.J.accessors[ai], T = CT[a.componentType], n = NC[a.type], at = dec.GetAttributeByUniqueId(mesh, id), dt = { 5120: M.DT_INT8, 5121: M.DT_UINT8, 5122: M.DT_INT16, 5123: M.DT_UINT16, 5125: M.DT_UINT32, 5126: M.DT_FLOAT32 }[a.componentType];
        const bytes = nP * n * T.BYTES_PER_ELEMENT;
        this.set.set(ai, heap(bytes, (q) => {
          dec.GetAttributeDataArrayForAllPoints(mesh, at, dt, bytes, q);
          return new T(M.HEAPU8.buffer.slice(q, q + bytes));
        }));
        a.count = nP;
      }
      delete p.extensions[DRACO];
      if (!Object.keys(p.extensions).length) delete p.extensions;
      for (const o of [mesh, buf, dec]) M.destroy(o);
    }
    view(i) {
      const v = this.J.bufferViews[i];
      return this.views.get(i) || this.B.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    }
    /** the numbers of an accessor, tightly packed, in their own type */
    raw(i) {
      if (this.set.has(i)) return this.set.get(i);
      const a = this.J.accessors[i], T = CT[a.componentType], n = NC[a.type], out = new T(a.count * n), s = T.BYTES_PER_ELEMENT;
      if (a.bufferView !== void 0) {
        const v = this.J.bufferViews[a.bufferView], b = this.view(a.bufferView), st = v.byteStride || n * s, o = a.byteOffset || 0, O = new Uint8Array(out.buffer);
        if (st === n * s) O.set(b.subarray(o, o + O.length));
        else for (let k = 0; k < a.count; k++) for (let j = 0; j < n * s; j++) O[k * n * s + j] = b[o + k * st + j];
      }
      if (a.sparse) {
        const q = a.sparse, get = (x, T2, n2) => {
          const b = this.view(x.bufferView), o = x.byteOffset || 0;
          return new T2(b.slice(o, o + n2 * T2.BYTES_PER_ELEMENT).buffer);
        }, I = get(q.indices, CT[q.indices.componentType], q.count), V = get(q.values, T, q.count * n);
        for (let k = 0; k < q.count; k++) for (let j = 0; j < n; j++) out[I[k] * n + j] = V[k * n + j];
      }
      this.set.set(i, out);
      return out;
    }
    /** ... as real numbers (normalized integers turned into fractions) */
    val(i) {
      const a = this.J.accessors[i], r = this.raw(i);
      if (r instanceof Float32Array) return r;
      const f = new Float32Array(r.length), m = a.normalized ? MX[a.componentType] : 1;
      for (let k = 0; k < f.length; k++) f[k] = Math.max(r[k] / m, -1);
      return f;
    }
    add(d, type, extra = {}) {
      const ct = +Object.keys(CT).find((k) => d instanceof CT[k]), n = NC[type], a = { componentType: ct, type, count: d.length / n, ...extra };
      if (extra.minmax) {
        delete a.minmax;
        a.min = Array(n).fill(Infinity);
        a.max = Array(n).fill(-Infinity);
        for (let i = 0; i < d.length; i++) {
          const k = i % n;
          if (d[i] < a.min[k]) a.min[k] = d[i];
          if (d[i] > a.max[k]) a.max[k] = d[i];
        }
      }
      this.J.accessors.push(a);
      this.set.set(this.J.accessors.length - 1, d);
      return this.J.accessors.length - 1;
    }
    imageOf(tex) {
      const t = this.J.textures[tex];
      if (!t) return;
      if (t.source !== void 0) return t.source;
      const e = Object.values(t.extensions || {})[0];
      return e && e.source;
    }
    image(i) {
      const m = this.J.images[i];
      if (m._data) return m._data;
      if (m.uri && m.uri.startsWith("data:")) {
        const s = atob(m.uri.slice(m.uri.indexOf(",") + 1)), b = new Uint8Array(s.length);
        for (let k = 0; k < b.length; k++) b[k] = s.charCodeAt(k);
        return b;
      }
      return m.bufferView === void 0 ? null : this.view(m.bufferView);
    }
    /** accessors in use, with what they are for */
    uses() {
      const U = /* @__PURE__ */ new Map(), put = (i, k) => {
        if (i !== void 0 && !U.has(i)) U.set(i, k);
      }, J = this.J;
      for (const m of J.meshes || []) for (const p of m.primitives) {
        put(p.indices, "index");
        for (const [k, v] of Object.entries(p.attributes)) put(v, k);
        for (const t of p.targets || []) for (const [k, v] of Object.entries(t)) put(v, "target " + k);
      }
      for (const s of J.skins || []) put(s.inverseBindMatrices, "bind");
      for (const a of J.animations || []) for (const c of a.channels) {
        const s = a.samplers[c.sampler];
        put(s.input, "time");
        put(s.output, "key " + c.target.path + (s.interpolation === "CUBICSPLINE" ? " cubic" : ""));
      }
      return U;
    }
    /** the file; only what is used is written. enc(kind, data, accessor) may return a packed form (pack.mjs) */
    write(enc) {
      const J = structuredClone(this.J), out = [], views = [], U = this.uses(), am = /* @__PURE__ */ new Map(), acs = [], eq = /* @__PURE__ */ new Map();
      let size = 0, full = 0;
      const view = (b, extra = {}) => {
        views.push({ buffer: 0, byteOffset: size, byteLength: b.length, ...extra });
        out.push(b);
        const pad = -b.length & 3;
        if (pad) out.push(new Uint8Array(pad));
        size += b.length + pad;
        return views.length - 1;
      };
      const same = (d, a) => {
        let h = 2166136261 ^ d.length;
        const b = new Uint32Array(d.buffer, d.byteOffset, d.byteLength >> 2);
        for (let i = 0; i < b.length; i++) h = Math.imul(h ^ b[i], 16777619) ^ h >>> 17;
        return `${h >>> 0}:${d.byteLength}:${a.type}:${a.componentType}:${!!a.normalized}`;
      };
      for (const [i, kind] of [...U].sort((a, b) => a[0] - b[0])) {
        const { bufferView, byteOffset, sparse, ...a } = J.accessors[i], d = this.raw(i), n = NC[a.type];
        a.count = d.length / n;
        const id = d.byteLength % 4 ? null : kind + same(d, a), old = id && eq.get(id);
        if (old !== void 0 && old !== null) {
          am.set(i, old);
          continue;
        }
        const e = enc && enc(kind, d, a);
        if (e) {
          views.push({ buffer: 1, byteOffset: full, byteLength: e.count * e.stride, ...e.mode === "ATTRIBUTES" && e.vertex ? { byteStride: e.stride } : {}, extensions: { EXT_meshopt_compression: { buffer: 0, byteOffset: size, byteLength: e.data.length, byteStride: e.stride, count: e.count, mode: e.mode, ...e.filter ? { filter: e.filter } : {} } } });
          out.push(e.data);
          const pad = -e.data.length & 3;
          if (pad) out.push(new Uint8Array(pad));
          size += e.data.length + pad;
          full += e.count * e.stride + (-e.count * e.stride & 3);
          a.bufferView = views.length - 1;
          Object.assign(a, e.accessor || {});
        } else {
          const w = n * d.BYTES_PER_ELEMENT;
          let b = new Uint8Array(d.buffer, d.byteOffset, d.byteLength), x = {};
          if (w % 4 && kind !== "index" && a.type !== "SCALAR") {
            const W = w + (-w & 3), q = new Uint8Array(W * a.count);
            for (let k = 0; k < a.count; k++) for (let j = 0; j < w; j++) q[k * W + j] = b[k * w + j];
            b = q;
            x = { byteStride: W };
          }
          a.bufferView = view(b, x);
        }
        am.set(i, acs.length);
        if (id) eq.set(id, acs.length);
        acs.push(a);
      }
      const re = (o2) => {
        for (const k in o2) o2[k] = am.get(o2[k]);
      };
      for (const m of J.meshes || []) for (const p of m.primitives) {
        p.attributes = { ...p.attributes };
        re(p.attributes);
        if (p.indices !== void 0) p.indices = am.get(p.indices);
        (p.targets || []).forEach(re);
      }
      for (const s of J.skins || []) if (s.inverseBindMatrices !== void 0) s.inverseBindMatrices = am.get(s.inverseBindMatrices);
      for (const a of J.animations || []) for (const s of a.samplers) {
        if (am.has(s.input)) {
          s.input = am.get(s.input);
          s.output = am.get(s.output);
        }
      }
      for (const a of J.animations || []) {
        const live2 = new Set(a.channels.map((c) => c.sampler));
        if (live2.size < a.samplers.length) {
          const mp = /* @__PURE__ */ new Map(), S = [];
          a.samplers.forEach((s, i) => {
            if (live2.has(i)) {
              mp.set(i, S.length);
              S.push(s);
            }
          });
          a.samplers = S;
          a.channels.forEach((c) => c.sampler = mp.get(c.sampler));
        }
      }
      J.accessors = acs;
      const ref = /* @__PURE__ */ new Set(), walk = (x) => {
        if (Array.isArray(x)) x.forEach(walk);
        else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
          if (/Texture$/.test(k) && v && v.index !== void 0) ref.add(v.index);
          if (k === "parallax" && v && v.texture !== void 0) ref.add(v.texture);
          if (k === "photoMaps" && v) {
            for (const q of ["albedo", "normal", "spec", "height"]) if (v[q] !== void 0) ref.add(v[q]);
          }
          if (/^(paint|detail|bump)$/.test(k) && v && v.texture !== void 0) ref.add(v.texture);
          walk(v);
        }
      };
      walk(J.materials || []);
      if (JSON.stringify(J.extras || {}).includes("exture")) (J.textures || []).forEach((_, i) => ref.add(i));
      const live = new Set([...ref].map((i) => this.imageOf(i))), im = /* @__PURE__ */ new Map(), tm = /* @__PURE__ */ new Map(), IM = [], TX = [];
      (J.images || []).forEach((m, i) => {
        if (!live.has(i)) return;
        const d = this.image(i);
        delete m._data;
        if (d) {
          delete m.uri;
          m.bufferView = view(d);
        }
        im.set(i, IM.length);
        IM.push(m);
      });
      (J.textures || []).forEach((t, i) => {
        if (!ref.has(i)) return;
        if (t.source !== void 0) t.source = im.get(t.source);
        for (const e of Object.values(t.extensions || {})) if (e.source !== void 0) e.source = im.get(e.source);
        tm.set(i, TX.length);
        TX.push(t);
      });
      const fix = (x) => {
        if (Array.isArray(x)) x.forEach(fix);
        else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
          if (/Texture$/.test(k) && v && v.index !== void 0) v.index = tm.get(v.index);
          if (/^(parallax|paint|detail|bump)$/.test(k) && v && v.texture !== void 0) v.texture = tm.get(v.texture);
          if (k === "photoMaps" && v) {
            for (const q of ["albedo", "normal", "spec", "height"]) if (v[q] !== void 0) v[q] = tm.get(v[q]);
          }
          fix(v);
        }
      };
      fix(J.materials || []);
      if (J.images) J.images = IM;
      if (J.textures) J.textures = TX;
      for (const k of ["images", "textures"]) if (J[k] && !J[k].length) delete J[k];
      J.bufferViews = views;
      J.buffers = [{ byteLength: size }];
      const use = new Set(J.extensionsUsed || []), need = new Set(J.extensionsRequired || []);
      if (full) {
        J.buffers.push({ byteLength: full, extensions: { EXT_meshopt_compression: { fallback: true } } });
        for (const s of [use, need]) s.add("EXT_meshopt_compression");
      }
      if (acs.length && [...U].some(([i, k]) => {
        const a = acs[am.get(i)];
        return k === "NORMAL" && a.componentType !== 5126 || k === "POSITION" && a.componentType !== 5126;
      })) {
        use.add("KHR_mesh_quantization");
        need.add("KHR_mesh_quantization");
      } else {
        use.delete("KHR_mesh_quantization");
        need.delete("KHR_mesh_quantization");
      }
      if (TX.some((t) => (t.extensions || {}).EXT_texture_webp)) use.add("EXT_texture_webp");
      if (use.size) J.extensionsUsed = [...use];
      else delete J.extensionsUsed;
      if (need.size) J.extensionsRequired = [...need];
      else delete J.extensionsRequired;
      let js = new TextEncoder().encode(JSON.stringify(J));
      const pj = -js.length & 3, total = 28 + js.length + pj + size, F = new Uint8Array(total), dv = new DataView(F.buffer);
      dv.setUint32(0, 1179937895, true);
      dv.setUint32(4, 2, true);
      dv.setUint32(8, total, true);
      dv.setUint32(12, js.length + pj, true);
      dv.setUint32(16, 1313821514, true);
      F.set(js, 20);
      F.fill(32, 20 + js.length, 20 + js.length + pj);
      let o = 20 + js.length + pj;
      dv.setUint32(o, size, true);
      dv.setUint32(o + 4, 5130562, true);
      o += 8;
      for (const b of out) {
        F.set(b, o);
        o += b.length;
      }
      return F;
    }
  };
  function sound(g) {
    const J = g.J, no = (t) => {
      throw new Error("the result is not sound: " + t);
    };
    for (const [mi, m] of (J.meshes || []).entries()) for (const p of m.primitives) {
      const v = p.attributes.POSITION;
      if (v === void 0 || !J.accessors[v]) no(`mesh ${mi} has no positions`);
      const n = J.accessors[v].count;
      for (const [k, i] of Object.entries(p.attributes)) {
        if (!J.accessors[i] || J.accessors[i].count !== n) no(`mesh ${mi}: ${k} does not fit`);
        const d = g.raw(i);
        if (d instanceof Float32Array) {
          for (const x of d) if (!(x - x === 0)) no(`mesh ${mi}: ${k} has broken numbers`);
        }
      }
      if (p.indices !== void 0) {
        for (const i of g.raw(p.indices)) if (i >= n) no(`mesh ${mi}: a triangle points outside`);
      }
    }
    for (const s of J.skins || []) if (s.inverseBindMatrices !== void 0 && J.accessors[s.inverseBindMatrices].count < s.joints.length) no("a skeleton is incomplete");
    for (const a of J.animations || []) for (const s of a.samplers) if (!J.accessors[s.input] || !J.accessors[s.output]) no("a clip lost its keys");
    return g;
  }
  function untransform(g) {
    const J = g.J, done = /* @__PURE__ */ new Map();
    for (const m of J.meshes || []) for (const p of m.primitives) {
      const mat = (J.materials || [])[p.material], ts = [], walk = (x) => {
        if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) {
          if (/Texture$/.test(k) && v && v.index !== void 0) ts.push(v);
          walk(v);
        }
      };
      walk(mat);
      if (!ts.some((t) => (t.extensions || {}).KHR_texture_transform)) {
        if (!(mat && mat._tt)) continue;
      }
      const q = mat._tt || (() => {
        const k = ts.map((t) => JSON.stringify((t.extensions || {}).KHR_texture_transform || {}));
        if (k.some((x) => x !== k[0]) || ts.some((t) => t.texCoord)) return null;
        for (const t of ts) {
          delete t.extensions.KHR_texture_transform;
          if (!Object.keys(t.extensions).length) delete t.extensions;
        }
        Object.defineProperty(mat, "_tt", { value: JSON.parse(k[0]), configurable: true, enumerable: false });
        return mat._tt;
      })();
      if (!q) continue;
      const ai = p.attributes.TEXCOORD_0, key = ai + JSON.stringify(q);
      if (ai === void 0) continue;
      if (!done.has(key)) {
        const u = g.val(ai).slice(), [ox, oy] = q.offset || [0, 0], [sx, sy] = q.scale || [1, 1], r = q.rotation || 0, c = Math.cos(r), s = Math.sin(r);
        for (let i = 0; i < u.length; i += 2) {
          const x = u[i] * sx, y = u[i + 1] * sy;
          u[i] = c * x + s * y + ox;
          u[i + 1] = -s * x + c * y + oy;
        }
        done.set(key, g.add(u, "VEC2"));
      }
      p.attributes.TEXCOORD_0 = done.get(key);
    }
    if (J.materials && !JSON.stringify(J.materials).includes("KHR_texture_transform")) {
      for (const k of ["extensionsUsed", "extensionsRequired"]) if (J[k]) J[k] = J[k].filter((e) => e !== "KHR_texture_transform");
    }
  }
  var mul = (a, b) => {
    const o = new Float64Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
      let s = 0;
      for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
      o[c * 4 + r] = s;
    }
    return o;
  };
  var trs = (t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) => {
    const [x, y, z, w] = q;
    return Float64Array.of((1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0, 2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0, 2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0, t[0], t[1], t[2], 1);
  };
  function world(g, clip, t = 0) {
    const N = g.J.nodes || [], par = Array(N.length).fill(-1), P = N.map((n) => ({ t: n.translation, r: n.rotation, s: n.scale, m: n.matrix }));
    N.forEach((n, i) => (n.children || []).forEach((c) => par[c] = i));
    if (clip !== void 0) {
      const a = g.J.animations[clip];
      for (const c of a.channels) {
        const s = a.samplers[c.sampler], k = { translation: "t", rotation: "r", scale: "s" }[c.target.path];
        if (!k || c.target.node === void 0) continue;
        const T = g.val(s.input), V = g.val(s.output), n = k === "r" ? 4 : 3, cub = s.interpolation === "CUBICSPLINE";
        let i = 0;
        while (i < T.length - 2 && T[i + 1] <= t) i++;
        const j = Math.min(i + 1, T.length - 1), f2 = s.interpolation === "STEP" || j === i ? 0 : Math.min(1, Math.max(0, (t - T[i]) / (T[j] - T[i]))), at = (q, m) => V[(cub ? q * 3 + 1 : q) * n + m];
        let d = 0;
        if (k === "r") for (let m = 0; m < 4; m++) d += at(i, m) * at(j, m);
        const o = [];
        for (let m = 0; m < n; m++) o.push(at(i, m) * (1 - f2) + at(j, m) * f2 * (d < 0 ? -1 : 1));
        if (k === "r") {
          const l = Math.hypot(...o) || 1;
          for (let m = 0; m < 4; m++) o[m] /= l;
        }
        P[c.target.node][k] = o;
        P[c.target.node].m = null;
      }
    }
    const W = Array(N.length), f = (i) => W[i] || (W[i] = par[i] < 0 ? L(i) : mul(f(par[i]), L(i))), L = (i) => P[i].m ? Float64Array.from(P[i].m) : trs(P[i].t, P[i].r, P[i].s);
    N.forEach((_, i) => f(i));
    return W;
  }
  var clipLength = (g, i) => Math.max(...g.J.animations[i].samplers.map((s) => {
    const T = g.val(s.input);
    return T[T.length - 1];
  }));
  function posed(g, ni, A, W) {
    const nd = g.J.nodes[ni], V = A.POSITION.d, n = V.length / 3, out = new Float32Array(V.length);
    if (nd.skin === void 0 || !A.JOINTS_0) {
      const m = W[ni];
      for (let i = 0; i < n; i++) {
        const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
        for (let k = 0; k < 3; k++) out[i * 3 + k] = m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k];
      }
      return out;
    }
    const s = g.J.skins[nd.skin], ib = s.inverseBindMatrices === void 0 ? null : g.val(s.inverseBindMatrices), M = s.joints.map((j, k) => ib ? mul(W[j], ib.subarray(k * 16, k * 16 + 16)) : W[j]), J = A.JOINTS_0.d, Q = A.WEIGHTS_0.d;
    for (let i = 0; i < n; i++) {
      const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
      let t = 0;
      for (let k = 0; k < 4; k++) t += Q[i * 4 + k];
      for (let q = 0; q < 4; q++) {
        const w = Q[i * 4 + q] / (t || 1);
        if (!w) continue;
        const m = M[J[i * 4 + q]];
        for (let k = 0; k < 3; k++) out[i * 3 + k] += w * (m[k] * x + m[4 + k] * y + m[8 + k] * z + m[12 + k]);
      }
    }
    return out;
  }

  // src/reduce/mirror.mjs
  function half(P, size) {
    const { V, I0: I, X, S, groups } = P, n = V.length / 3, m = I.length / 3, q = size * 2e-5;
    if (m < 400) return null;
    for (const ax of [0, 2]) {
      let lo = 1e30, hi = -1e30;
      for (const i of I) {
        const x = V[i * 3 + ax];
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
      const c = Math.abs(lo + hi) < size * 1e-3 ? 0 : (lo + hi) / 2, on = (i) => Math.abs(V[i * 3 + ax] - c) <= q, side = (i) => on(i) ? 0 : V[i * 3 + ax] > c ? 1 : -1;
      const cell = q * 4, at = /* @__PURE__ */ new Map(), pl = new Int32Array(n).fill(-1), rep = [], key = (a, b, d) => a + "," + b + "," + d, find2 = (x, y, z) => {
        const a = Math.floor(x / cell), b = Math.floor(y / cell), d = Math.floor(z / cell);
        for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) for (const p of at.get(key(a + i, b + j, d + k)) || []) if (Math.abs(rep[p][0] - x) < q && Math.abs(rep[p][1] - y) < q && Math.abs(rep[p][2] - z) < q) return p;
        return -1;
      };
      const used = new Set(I);
      let ok = true;
      for (const i of used) {
        const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
        let p = find2(x, y, z);
        if (p < 0) {
          p = rep.length;
          rep.push([x, y, z]);
          const k = key(Math.floor(x / cell), Math.floor(y / cell), Math.floor(z / cell));
          at.has(k) ? at.get(k).push(p) : at.set(k, [p]);
        }
        pl[i] = p;
      }
      const mir = new Int32Array(rep.length);
      let lost = 0;
      rep.forEach((r, p) => {
        const s = [...r];
        s[ax] = 2 * c - s[ax];
        mir[p] = find2(...s);
        if (mir[p] < 0) lost++;
      });
      if (lost) continue;
      const T = /* @__PURE__ */ new Map(), id = (a, b, d) => {
        while (a > b || a > d) [a, b, d] = [b, d, a];
        return a + "," + b + "," + d;
      }, H = [], O = [];
      for (let t = 0; t < m && ok; t++) {
        const s = [side(I[t * 3]), side(I[t * 3 + 1]), side(I[t * 3 + 2])];
        if (s.includes(1) && s.includes(-1) || !s.some(Boolean)) {
          ok = false;
          break;
        }
        if (s.includes(1)) H.push(t);
        else {
          const k = id(pl[I[t * 3]], pl[I[t * 3 + 1]], pl[I[t * 3 + 2]]);
          if (T.has(k)) ok = false;
          T.set(k, t);
        }
      }
      if (!ok || H.length * 2 !== m) continue;
      const N = groups.find((g) => g.name === "NORMAL"), alike = (a, b) => {
        for (let k = 0; k < S; k++) if (Math.abs(X[a * S + k] - X[b * S + k]) > (N && k >= N.at && k < N.at + 3 ? 0.03 : 2e-3 * (1 + Math.abs(X[a * S + k])))) return false;
        return true;
      }, pair = new Int32Array(n).fill(-1);
      for (const t of H) {
        const a = I[t * 3], b = I[t * 3 + 1], d = I[t * 3 + 2], o = T.get(id(mir[pl[a]], mir[pl[d]], mir[pl[b]]));
        if (o === void 0) {
          ok = false;
          break;
        }
        for (const x of [a, b, d]) {
          const w = mir[pl[x]];
          let y = -1;
          for (let k = 0; k < 3; k++) if (pl[I[o * 3 + k]] === w) y = I[o * 3 + k];
          if (y < 0 || pair[x] >= 0 && pair[x] !== y && !alike(pair[x], y)) ok = false;
          if (pair[x] < 0) pair[x] = y;
        }
        if (!ok) break;
      }
      if (!ok) continue;
      const J = new Uint32Array(H.length * 3);
      H.forEach((t, k) => {
        J[k * 3] = I[t * 3];
        J[k * 3 + 1] = I[t * 3 + 1];
        J[k * 3 + 2] = I[t * 3 + 2];
      });
      const mid = new Uint8Array(n);
      for (const i of J) if (on(i)) mid[i] = 1;
      return { I: J, plane: { ax, c, mid }, whole(r) {
        const K = r.I, out = new Uint32Array(K.length * 2);
        out.set(K);
        for (let t = 0; t < K.length; t += 3) {
          out[K.length + t] = pair[K[t]];
          out[K.length + t + 1] = pair[K[t + 2]];
          out[K.length + t + 2] = pair[K[t + 1]];
        }
        if (!r.moved) return { ...r, I: out };
        const M = r.moved, k = M.id.length, id2 = [], A = [], B = [], F = [], W = [];
        const seen = new Set(M.id);
        for (let i = 0; i < k; i++) {
          const y = pair[M.id[i]];
          if (seen.has(y)) continue;
          id2.push(y);
          const v = [M.V[i * 3], M.V[i * 3 + 1], M.V[i * 3 + 2]];
          v[ax] = 2 * c - v[ax];
          A.push(...v);
          const f = [0, 1, 2].map((j) => M.from[i * 3 + j]), own = f.some((x) => pair[x] < 0), g = own ? [y, y, y] : f.map((x) => pair[x]), w = own ? [1, 0, 0] : [0, 1, 2].map((j) => M.w[i * 3 + j]), f0 = own ? [M.id[i], M.id[i], M.id[i]] : f;
          F.push(...g);
          W.push(...w);
          for (let s = 0; s < S; s++) {
            let x = M.X[i * S + s];
            for (let j = 0; j < 3; j++) x += w[j] * (X[g[j] * S + s] - X[f0[j] * S + s]);
            if (N && s >= N.at && s < N.at + 3) x = M.X[i * S + s] * (s - N.at === ax ? -1 : 1);
            B.push(x);
          }
        }
        const cat = (C, a, b) => {
          const o = new C(a.length + b.length);
          o.set(a);
          o.set(b, a.length);
          return o;
        };
        return { ...r, I: out, moved: { id: cat(Uint32Array, M.id, id2), V: cat(Float32Array, M.V, A), X: cat(Float32Array, M.X, B), from: cat(Uint32Array, M.from, F), w: cat(Float32Array, M.w, W) } };
      } };
    }
    return null;
  }

  // src/reduce/vendor/meshopt_simplifier.mjs
  var MeshoptSimplifier = (function() {
    var wasm = "b9H79Tebbbe;veC9Geueu9Geub9Gbb9Gsuuuuuuuuuuuu99uueu9Gvuuuuub9Gruuuuuuub9Gouuuuuue999Gvuuuuueu9Gzuuuuuuuuuuu99uuuub9Gquuuuuuu99uueu9GPuuuuuuuuuuu99uueu9Gquuuuuuuu99ueu9Gruuuuuu99eu9Gwuuuuuu99ueu9Giuuue999GDuuuuuuuuueu9Gkuuuuuuuu99uub9Gluuuueu9Gluuuub9Giuuueui3EdilvorlwDiqkrxmPszdHObAAbeAlve9Weiiviebeoweuecj:Gdkr:Sdmo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bbz9TW79O9V9Wt9F79P9T9W29P9M95bw8E9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9OcttV9P9I91tW7bD8A9TW79O9V9Wt9F79P9T9W29P9M959x9Pt9O9v9W9K9HtWbqQ9TW79O9V9Wt9F79P9T9W29P9M959t29V9W9W95bkX9TW79O9V9Wt9F79P9T9W29P9M959qV919UWbmQ9TW79O9V9Wt9F79P9T9W29P9M959q9V9P9Ut7bPX9TW79O9V9Wt9F79P9T9W29P9M959t9J9H2WbsP9TW79O9V9Wt9FVW9TW79Obza9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9WbA59TW79O9V9Wt9F9NW9UWV9HtW9q9V79Pt9P9V9U9sW9T9H9WbCl79IV9RbXDwebcekdKYq:p:1dElbzOk:Q:tekYue99iuQ99eui99Due99xue9:w998Jjjjjbcj;sb9Rgs8Kjjjjbcbhzasc:Cefcbc;Kbz:xjjjb8AdnabaeSmbabaeadcdtz:wjjjb8AkdnamcdGTmbalcrfci4cbyd;y:L:cjbHjjjjbbhHasc:Cefasyd;8egecdtfaHBdbasaecefBd;8ecbhlcbhednadTmbabheadhOinaHaeydbci4fcb86bbaeclfheaOcufgOmbkcbhlabheadhOinaHaeydbgAci4fgCaCRbbgCceaAcrGgAtV86bbaCcu7aA4ceGalfhlaeclfheaOcufgOmbkcualcdtalcFFFFi0Ehekaecbyd;y:L:cjbHjjjjbbhzasc:Cefasyd;8egecdtfazBdbasaecefBd;8ealcd4alfhOcehHinaHgecethHaeaO6mbkcbhXcuaecdtgOaecFFFFi0Ecbyd;y:L:cjbHjjjjbbhHasc:Cefasyd;8egAcdtfaHBdbasaAcefBd;8eaHcFeaOz:xjjjbhQdnadTmbaecufhLcbhKindndnaQabaKcdtfgYydbgAc:v;t;h;Ev2aLGgOcdtfgCydbgHcuSmbceheinazaHcdtfydbaASmdaOaefhHaecefheaQaHaLGgOcdtfgCydbgHcu9hmbkkazaXcdtfaABdbaCaXBdbaXhHaXcefhXkaYaHBdbaKcefgKad9hmbkkaQcbyd;C:L:cjbH:bjjjbbasasyd;8ecufBd;8ekcbh8AcualcefgecdtaecFFFFi0Ecbyd;y:L:cjbHjjjjbbhKasc:Cefasyd;8egecdtfaKBdbasaKBdNeasaecefBd;8ecuadcitadcFFFFe0Ecbyd;y:L:cjbHjjjjbbhEasc:Cefasyd;8egecdtfaEBdbasaEBd:yeasaecefBd;8eascNefabadalcbz:cjjjbcualcdtgealcFFFFi0Eg3cbyd;y:L:cjbHjjjjbbhHasc:Cefasyd;8egOcdtfaHBdbasaOcefBd;8ea3cbyd;y:L:cjbHjjjjbbhXasc:Cefasyd;8egOcdtfaXBdbasaOcefBd;8eaHaXaialavazasc:Cefz:djjjbalcbyd;y:L:cjbHjjjjbbh5asc:Cefasyd;8egOcdtfa5BdbasaOcefBd;8ea3cbyd;y:L:cjbHjjjjbbhOasc:Cefasyd;8egAcdtfaOBdbasaAcefBd;8ea3cbyd;y:L:cjbHjjjjbbhAasc:Cefasyd;8egCcdtfaABdbasaCcefBd;8eaOcFeaez:xjjjbh8EaAcFeaez:xjjjbh8FdnalTmbindnaKa8AgAcefg8AcdtfydbgCaKaAcdtgefydbgOSmbaCaO9RhYaEaOcitfhaa8Faefhha8EaefhLcbhCindndnaaaCcitfydbgQaA9hmbaLaABdbahaABdbxekdnaKaQcdtggfgeclfydbgOaeydbgeSmbaOae9RhOaEaecitfheinaeydbaASmdaecwfheaOcufgOmbkka8FagfgeaAaQaeydbcuSEBdbaLaQaAaLydbcuSEBdbkaCcefgCaY9hmbkka8Aal9hmbkaHhOaXhAa8EhQa8FhCcbheindndnaeaOydbgL9hmbdnaeaAydbgL9hmbaQydbhLdnaCydbgYcu9hmbaLcu9hmba5aefcb86bbxikdnaYcuSmbaLcuSmbaeaYSmbaHaYcdtfydbaHaLcdtfydb9hmba5aefcd86bbxika5aefhadnaeaYSmbaeaLSmbaace86bbxikaacv86bbxdkdnaeaXaLcdtgYfydb9hmbdnaCydbgacuSmbaeaaSmbaQydbggcuSmbaeagSmba8FaYfydbghcuSmbahaLSmba8EaYfydbgYcuSmbaYaLSmbaHaacdtfydbgLaHaYcdtfydb9hmbaLaHagcdtfydbgYSmbaYaHahcdtfydb9hmba5aefcd86bbxika5aefcv86bbxdka5aefcv86bbxeka5aefa5aLfRbb86bbkaOclfhOaAclfhAaQclfhQaCclfhCalaecefge9hmbkdnamcaGTmbcbh8Jindndna5a8Jfg8KRbbg8Lc9:fPlbeebekdndndnaHa8Jcdtfydbgea8J9hmbcbhYcbh8MaqTmednazTmbcbh8Ma8JheinaqazaecdtgefydbfRbbce4a8MVceGh8MaXaefydbgea8J9hmbxikkcbh8Ma8JheinaqaefRbbce4a8MVceGh8MaXaecdtfydbgea8J9hmbxdkka5aefRbbhexeka8JheindnaKaecdtg8AfgeclfydbgOaeydbgeSmbaOae9RhgaEaecitfhhaHa8AfhacbhLinahaLcitfydbgQhednindnaKaecdtgCfgeclfydbgOaeydbgeSmbaOae9RhOaEaecitfheaaydbhAdninaHaeydbcdtfydbaASmeaecwfheaOcufgOTmdxbkkcbhexdkaXaCfydbgeaQ9hmbkcehekaYaeVhYaLcefgLag9hmbkkaXa8Afydbgea8J9hmbka8LclciaYceGEa8MEheka8Kae86bbka8Jcefg8Jal9hmbkkdnaqTmbdndnazTmbazheaHhOalhAindnaqaeydbfRbbceGTmba5aOydbfcv86bbkaeclfheaOclfhOaAcufgAmbxdkkaqheaHhOalhAindnaeRbbceGTmba5aOydbfcv86bbkaecefheaOclfhOaAcufgAmbkkaHhealhAa5hOindna5aeydbfRbbcv9hmbaOcv86bbkaeclfheaOcefhOaAcufgAmbkkamceGTmba5healhOindndnaeRbbcufPlbeebekaecv86bbkaecefheaOcufgOmbkkcbh8Ncualcx2alc;v:Q;v:Qe0Ecbyd;y:L:cjbHjjjjbbh8Kasc:Cefasyd;8egecdtfa8KBdbasaecefBd;8eascbBd:qeas9cb83i1ea8Kaialavazasc1efz:ejjjbhydndnaDmbcbh8PcbhaxekcbhaawhecbhOindnaeIdbJbbbb9ETmbasaacdtfaOBdbaacefhakaeclfheaDaOcefgO9hmbkcuaaal2gecdtaecFFFFi0Ecbyd;y:L:cjbHjjjjbbh8Pasc:Cefasyd;8egecdtfa8PBdbasaecefBd;8ealTmbdnaambcbhaxekarcd4hgdnazTmbaacdthhcbhLa8PhYinaoazaLcdtfydbag2cdtfhQasheaYhOaahAinaOaQaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaOclfhOaAcufgAmbkaYahfhYaLcefgLal9hmbxdkkaacdthhcbhLa8PhYinaoaLag2cdtfhQasheaYhOaahAinaOaQaeydbcdtgCfIdbawaCfIdbNUdbaeclfheaOclfhOaAcufgAmbkaYahfhYaLcefgLal9hmbkkcualc8S2gOalc;D;O;f8U0EgCcbyd;y:L:cjbHjjjjbbheasc:Cefasyd;8egAcdtfaeBdbasaAcefBd;8eaecbaOz:xjjjbhIcbh8RcbhgdnaaTmbcbh8NaCcbyd;y:L:cjbHjjjjbbhgasc:Cefasyd;8egecdtfagBdbasaecefBd;8eagcbaOz:xjjjb8Acuaaal2gecltgOaecFFFFb0Ecbyd;y:L:cjbHjjjjbbh8Rasc:Cefasyd;8egecdtfa8RBdbasaecefBd;8ea8RcbaOz:xjjjb8AamcjjjjdGTmbcualcltgealcFFFFb0Ecbyd;y:L:cjbHjjjjbbh8Nasc:Cefasyd;8egOcdtfa8NBdbasaOcefBd;8ea8Ncbaez:xjjjb8AkdnadTmbcbhQabhOina8KaOclfydbgLcx2fgeIdba8KaOydbgYcx2fgAIdbg8S:tgRa8KaOcwfydbghcx2fgCIdlaAIdlg8U:tg8VNaeIdla8U:tg8WaCIdba8S:tg8XN:tg8Ya8YNa8WaCIdwaAIdwg8Z:tg80NaeIdwa8Z:tg8Wa8VN:tg81a81Na8Wa8XNaRa80N:tg80a80NMMg8V:rhBa8Yh8Xa80h8Wa81hRdna8VJbbbb9EgATmba8YaB:vh8Xa80aB:vh8Wa81aB:vhRkaIaHaYcdtfydbgCc8S2fgeaRaB:rg8VaRNNg83aeIdbMUdbaea8Wa8Va8WNgUNg85aeIdlMUdlaea8Xa8Va8XNg86Ng87aeIdwMUdwaeaRaUNgUaeIdxMUdxaea86aRNg88aeIdzMUdzaea8Wa86Ng89aeIdCMUdCaeaRa8Va8Xa8ZNaRa8SNa8Ua8WNMM:mg8:Ng86NgRaeIdKMUdKaea8Wa86Ng8WaeId3MUd3aea8Xa86Ng8XaeIdaMUdaaea86a8:Ng86aeId8KMUd8Kaea8VaeIdyMUdyaIaHaLcdtfydbgLc8S2fgea83aeIdbMUdbaea85aeIdlMUdlaea87aeIdwMUdwaeaUaeIdxMUdxaea88aeIdzMUdzaea89aeIdCMUdCaeaRaeIdKMUdKaea8WaeId3MUd3aea8XaeIdaMUdaaea86aeId8KMUd8Kaea8VaeIdyMUdyaIaHahcdtfydbgYc8S2fgea83aeIdbMUdbaea85aeIdlMUdlaea87aeIdwMUdwaeaUaeIdxMUdxaea88aeIdzMUdzaea89aeIdCMUdCaeaRaeIdKMUdKaea8WaeId3MUd3aea8XaeIdaMUdaaea86aeId8KMUd8Kaea8VaeIdyMUdydna8NTmbdnaATmba8YaB:vh8Ya80aB:vh80a81aB:vh81ka8NaCcltfgeaBJbbbZNgRa80Ng8VaeIdlMUdlaeaRa8YNg8WaeIdwMUdwaeaRa81Ng8XaeIdbMUdbaeaRa8S:ma81Na8Ua80N:ta8Za8YN:tNgRaeIdxMUdxa8NaLcltfgea8VaeIdlMUdlaea8WaeIdwMUdwaea8XaeIdbMUdbaeaRaeIdxMUdxa8NaYcltfgea8VaeIdlMUdlaea8WaeIdwMUdwaea8XaeIdbMUdbaeaRaeIdxMUdxkaOcxfhOaQcifgQad6mbkkdnalTmbJq;x8J88J;n;m;m89J:v:;;w8ZamczGEamc;abGEh80cbhOaHhCazhQaIhea8KhAindnaOaCydb9hmbaOhLdnazTmbaQydbhLka80hRdnaqTmbJbbjZa80aqaLfRbbclGEhRkaecxfgLaLIdbJbbbbMUdbaeczfgLaLIdbJbbbbMUdbaecCfgLaLIdbJbbbbMUdbaeaRaecyfgLIdbg8YNgRaeIdbMUdbaeclfgYaRaYIdbMUdbaecwfgYaRaYIdbMUdbaecKfgYaYIdbaAIdbg8WaRN:tUdbaAcwfIdbh8Vaec3fgYaYIdbaRaAclfIdbg8XN:tUdbaecafgYaYIdbaRa8VN:tUdbaec8KfgYIdbh81aLa8YaRMUdbaYa81aRa8Va8VNa8Wa8WNa8Xa8XNMMNMUdbkaCclfhCaQclfhQaec8SfheaAcxfhAalaOcefgO9hmbkkdnadTmbcbh8AabhLinaba8AcdtfhYcbheindna5aLaefydbgCfRbbgOTmba5aYaec:G:G:cjbfydbcdtfydbgQfRbbcFeGgATmbdnaOclSghmbaOci6mbaAclSmbaAcd0mekdnaOcd0mba8EaCcdtfydbaQ9hmekdnaAcd0mba8FaQcdtfydbaC9hmekdndnahmbaAcl9hmekaOciSmeaAciSmekJbbbZJbbbZJbbacaAcdSEaOcdSEhUdna8KaYaec:K:G:cjbfydbcdtfydbcx2fgOIdwa8KaCcx2fgAIdwg86:tg8Sa8KaQcx2fghIdwa86:tg8Xa8XNahIdbaAIdbg8U:tg80a80NahIdlaAIdlg8Z:tg8Va8VNMMg81Na8Xa8Sa8XNaOIdba8U:tg83a80Na8VaOIdla8Z:tg85NMMg8WN:tg8Ya8YNa83a81Na80a8WN:tgRaRNa85a81Na8Va8WN:tg8Wa8WNMMgBJbbbb9ETmba8YaB:rgB:vh8Ya8WaB:vh8WaRaB:vhRkaUa81:rNgBa8Ya86NaRa8UNa8Za8WNMM:mg81Ng87a81Nh88a80a85Na8Va83N:tg81a81Na8Va8SNa8Xa85N:tg8Va8VNa8Xa83Na80a8SN:tg8Xa8XNMMg83:rh80a8Ya87Nh85a8Wa87Nh89aRa87Nh87a8WaBa8YNg8SNh8:a8SaRNhZaRaBa8WNgnNhca8Ya8SNh8Ya8WanNh8WaRaBaRNNh8Sdna83Jbbbb9ETmba81a80:vh81a8Xa80:vh8Xa8Va80:vh8VkaIaHaCcdtfydbc8S2fgOaOIdba8Sa8VaUa80:rNgRa8VNNMg80MUdbaOa8Wa8XaRa8XNg8SNMg83aOIdlMUdlaOa8Ya81aRa81Ng8WNMg8YaOIdwMUdwaOaca8Va8SNMg8SaOIdxMUdxaOaZa8Wa8VNMgUaOIdzMUdzaOa8:a8Xa8WNMg8WaOIdCMUdCaOa87a8VaRa81a86Na8Va8UNa8Za8XNMMg86:mNgRNMg8VaOIdKMUdKaOa89a8XaRNMg8XaOId3MUd3aOa85a81aRNMg81aOIdaMUdaaOa88a86aRN:tgRaOId8KMUd8KaOaBaOIdyMUdyaIaHaQcdtfydbc8S2fgOa80aOIdbMUdbaOa83aOIdlMUdlaOa8YaOIdwMUdwaOa8SaOIdxMUdxaOaUaOIdzMUdzaOa8WaOIdCMUdCaOa8VaOIdKMUdKaOa8XaOId3MUd3aOa81aOIdaMUdaaOaRaOId8KMUd8KaOaBaOIdyMUdykaeclfgecx9hmbkaLcxfhLa8Acifg8Aad6mbkkdnamcjeGTmbalTmbcbh9cindnaKa9cgecdtgOfydbghaKaecefg9ccdtfydbg8M9pmba8Kaecx2fhDaIaHaOfydbgCc8S2fh8AindnaHaEahcitfgeydbgLcdtfydbg8JaC0mbaeydlh8LcuhAaLheindnaKaecdtgYfgeclfydbgOaeydbgeSmbaOae9RhOaEaecitfheindnaHaeydbcdtfydbaC9hmbaAcu9hhQaLhAaQmbaeclfydbhAkaecwfheaOcufgOmbkkaXaYfydbgeaL9hmbkaAaLSmbaAcuSmba8KaLcx2fgeIdbaDIdbg81:tgRa8Ka8Lcx2fgOIdlaDIdlg80:tg8XNaeIdla80:tg8VaOIdba81:tg8YN:tg86a8KaAcx2fgAIdba81:tg8Za8VNaAIdla80:tg83aRN:tg8SNa8VaOIdwaDIdwgB:tg8UNaeIdwaB:tg8Wa8XN:tg85a83a8WNaAIdwaB:tg87a8VN:tgUNa8Wa8YNaRa8UN:tg88a87aRNa8Za8WN:tg89NMMa86a86Na85a85Na88a88NMM:rJ:A:z9z:;Na8Sa8SNaUaUNa89a89NMM:rN9Gmbdna8Ua8Wa8WNaRaRNa8Va8VNMMg8SNa8Wa8Ua8WNa8YaRNa8Va8XNMMg86N:tg8Ua8UNa8Ya8SNaRa86N:tg8Ya8YNa8Xa8SNa8Va86N:tg86a86NMMg8XJbbbb9ETmba8Ua8X:rg8X:vh8Ua86a8X:vh86a8Ya8X:vh8Yka8S:rg8Xa8UaBNa8Ya81Na80a86NMM:mgUNg85aUNhUa8Ua85Nh88a86a85Nh89a8Ya85Nh8:a86a8Xa8UNg85NhZa85a8YNhna8Ya8Xa86NgcNhJa8Ua85Nh8Ua86acNh86a8Ya8Xa8YNNh85dna87a8SNa8Wa87a8WNa8ZaRNa8Va83NMMg8YN:tg8Wa8WNa8Za8SNaRa8YN:tgRaRNa83a8SNa8Va8YN:tg8Va8VNMMg8YJbbbb9ETmba8Wa8Y:rg8Y:vh8Wa8Va8Y:vh8VaRa8Y:vhRka8Aa8AIdba85aRa8XaRNNMg8SMUdba8Aa86a8Va8Xa8VNg8ZNMg86a8AIdlMUdla8Aa8Ua8Wa8Xa8WNg8YNMg8Ua8AIdwMUdwa8AaJaRa8ZNMg8Za8AIdxMUdxa8Aana8YaRNMg83a8AIdzMUdza8AaZa8Va8YNMg85a8AIdCMUdCa8Aa8:aRa8Xa8WaBNaRa81Na80a8VNMMg81:mNg8YNMgRa8AIdKMUdKa8Aa89a8Va8YNMg8Va8AId3MUd3a8Aa88a8Wa8YNMg8Wa8AIdaMUdaa8AaUa81a8YN:tg8Ya8AId8KMUd8Ka8Aa8Xa8XMg8Xa8AIdyMUdyaIa8Jc8S2fgea8SaeIdbMUdbaea86aeIdlMUdlaea8UaeIdwMUdwaea8ZaeIdxMUdxaea83aeIdzMUdzaea85aeIdCMUdCaeaRaeIdKMUdKaea8VaeId3MUd3aea8WaeIdaMUdaaea8YaeId8KMUd8Kaea8XaeIdyMUdykahcefgha8M9hmbkka9cal9hmbkkdnadTmbaaTmbcbhYinJbbbbh80a8KabaYcdtfgeclfydbgLcx2fgOIdwa8Kaeydbghcx2fgAIdwg8Z:tg8Va8VNaOIdbaAIdbg83:tg8Wa8WNaOIdlaAIdlg85:tg8Xa8XNMMg8Sa8Kaecwfydbg8Acx2fgeIdwa8Z:tg8YNa8Va8YNa8WaeIdba83:tg81Na8XaeIdla85:tgBNMMgRa8VN:tJbbbbJbbjZa8Sa8Ya8YNa81a81NaBaBNMMg8UNaRaRN:tg86:va86Jbbbb9BEg86Nh88a8Ua8VNaRa8YN:ta86Nh89a8SaBNaRa8XN:ta86Nh8:a8Ua8XNaRaBN:ta86NhZa8Sa81NaRa8WN:ta86Nhna8Ua8WNaRa81N:ta86Nhca8WaBNa8Xa81N:tgRaRNa8Xa8YNa8VaBN:tgRaRNa8Va81Na8Wa8YN:tgRaRNMM:rJbbbZNhRa8Pahaa2g8JcdtfhOa8Pa8Aaa2g8McdtfhAa8PaLaa2gDcdtfhCa8Z:mhJa85:mh9ea83:mhTascjdfheaahQJbbbbhBJbbbbh86Jbbbbh8SJbbbbh8UJbbbbh8ZJbbbbh83Jbbbbh85Jbbbbh87JbbbbhUinaecwfaRa89aCIdbaOIdbg8Y:tg8XNa88aAIdba8Y:tg81NMg8VNUdbaeclfaRaZa8XNa8:a81NMg8WNUdbaeaRaca8XNana81NMg8XNUdbaecxfaRaJa8VNa9ea8WNa8YaTa8XNMMMg8YNUdbaRa8Va8WNNa8ZMh8ZaRa8Va8XNNa8UMh8UaRa8Wa8XNNa8SMh8SaRa8Ya8YNNaUMhUaRa8Va8YNNa87Mh87aRa8Wa8YNNa85Mh85aRa8Xa8YNNa83Mh83aRa8Va8VNNa86Mh86aRa8Wa8WNNaBMhBaRa8Xa8XNNa80Mh80aOclfhOaCclfhCaAclfhAaeczfheaQcufgQmbkagahc8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdyagaLc8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdyaga8Ac8S2fgea80aeIdbMUdbaeaBaeIdlMUdlaea86aeIdwMUdwaea8SaeIdxMUdxaea8UaeIdzMUdzaea8ZaeIdCMUdCaea83aeIdKMUdKaea85aeId3MUd3aea87aeIdaMUdaaeaUaeId8KMUd8KaeaRaeIdyMUdya8Ra8JcltfhLcbhOaahCinaLaOfgeascjdfaOfgAIdbaeIdbMUdbaeclfgQaAclfIdbaQIdbMUdbaecwfgQaAcwfIdbaQIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaOczfhOaCcufgCmbka8RaDcltfhLcbhOaahCinaLaOfgeascjdfaOfgAIdbaeIdbMUdbaeclfgQaAclfIdbaQIdbMUdbaecwfgQaAcwfIdbaQIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaOczfhOaCcufgCmbka8Ra8McltfhLcbhOaahCinaLaOfgeascjdfaOfgAIdbaeIdbMUdbaeclfgQaAclfIdbaQIdbMUdbaecwfgQaAcwfIdbaQIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaOczfhOaCcufgCmbkaYcifgYad6mbkkcbhAdndnamcwGgSmbJbbbbh86cbh9hcbh9icbh6xekcbh9ha3cbyd;y:L:cjbHjjjjbbh6asc:Cefasyd;8egecdtfa6BdbasaecefBd;8ecua6alabadaHz:fjjjbgCcltaCcjjjjiGEcbyd;y:L:cjbHjjjjbbh9iasc:Cefasyd;8egecdtfa9iBdbasaecefBd;8ea9iaCa6a8Kalz:gjjjbJFFuuh86aCTmba9iheaChOinaeIdbgRa86a86aR9EEh86aeclfheaOcufgOmbkaCh9hkdnalTmbaKclfheaKydbhCa5hOalhQcbhAincbaeydbgLaC9RaORbbcpeGEaAfhAaOcefhOaeclfheaLhCaQcufgQmbkaAce4hAkcuadaA9Rcifg9kcx2a9kc;v:Q;v:Qe0Ecbyd;y:L:cjbHjjjjbbh0asc:Cefasyd;8egecdtfa0BdbasaecefBd;8ecua9kcdta9kcFFFFi0Ecbyd;y:L:cjbHjjjjbbh9masc:Cefasyd;8egecdtfa9mBdbasaecefBd;8ea3cbyd;y:L:cjbHjjjjbbh9nasc:Cefasyd;8egecdtfa9nBdbasaecefBd;8ealcbyd;y:L:cjbHjjjjbbh9oasc:Cefasyd;8egecdtfa9oBdbasaecefBd;8eaxaxNayJbbjZamclGEg9pa9pN:vh87JbbbbhUdnadak9nmbdna9kci6mbamcjdGh9qaaclth9ra0cwfh9sJbbbbh85JbbbbhUinascNefabadalaHz:cjjjbabh8Acbh3cbh9tinaba9tcdtfh8McbheindnaHa8AaefydbgAcdtghfydbgCaHa8Maec:W:G:cjbfydbcdtfydbgOcdtg8JfydbgQSmba5aOfRbbgYco2a5aAfRbbgLfRb;a:G:cjbg8LaLco2aYfgDRb;a:G:cjbg9cVcFeGTmbdnaQaC9nmbaDRb;W:G:cjbcFeGmekdnaLcufcFeGce0mbaYTmba8EahfydbaO9hmekdnaLTmbaYcufcFeGce0mba8Fa8JfydbaA9hmeka0a3cx2fgCaOaAa9ccFeGgQEBdlaCaAaOaQEBdbaCaQa8LGcb9hBdwa3cefh3kaeclfgecx9hmbkdna9tcifg9tad9pmba8Acxfh8Aa3cifa9k9nmekka3TmdcbhDinaIaHa0aDcx2fghydbgLcdtgCfydbg8Jc8S2fgeIdwa8KahydlgYcx2fgOIdwg8WNaeIdzaOIdbg8XNaeIdaMgRaRMMa8WNaeIdlaOIdlg8YNaeIdCa8WNaeId3MgRaRMMa8YNaeIdba8XNaeIdxa8YNaeIdKMgRaRMMa8XNaeId8KMMM:lhRJbbbbJbbjZaeIdyg8V:va8VJbbbb9BEh8Vdndnahydwg8MmbJFFuuhBxekJbbbbJbbjZaIaHaYcdtfydbc8S2fgeIdyg81:va81Jbbbb9BEaeIdwa8KaLcx2fgOIdwg81NaeIdzaOIdbg80NaeIdaMgBaBMMa81NaeIdlaOIdlgBNaeIdCa81NaeId3Mg81a81MMaBNaeIdba80NaeIdxaBNaeIdKMg81a81MMa80NaeId8KMMM:lNhBka8VaRNh80dnaaTmbagaLc8S2fgAIdwa8WNaAIdza8XNaAIdaMgRaRMMa8WNaAIdla8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8PaYaa2gQcdtfhOa8RaLaa2g8AcltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbkaR:lgRa81aRa819DEaRa9qEh8Sdndna8MmbJbbbbhRxekagaYc8S2fgAIdwa8KaLcx2fgeIdwg8WNaAIdzaeIdbg8XNaAIdaMgRaRMMa8WNaAIdlaeIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8Pa8AcdtfhOa8RaQcltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbkaR:lgRa81aRa819DEaRa9qEhRka80a8SMh80aBaRMhBdndndna5aLfRbbc9:fPibeedkdna8Fa8Ea8EaCfydbaYSEaXaCfydbgQcdtfydbgCcu9hmbaXaYcdtfydbhCkagaQc8S2fgAIdwa8KaCcx2fgeIdwg8WNaAIdzaeIdbg8XNaAIdaMgRaRMMa8WNaAIdlaeIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8PaCaa2g8AcdtfhOa8RaQaa2g8JcltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbkaR:lgRa81aRa819DEaRa9qEh8Sdndna8MmbJbbbbhRxekagaCc8S2fgAIdwa8KaQcx2fgeIdwg8WNaAIdzaeIdbg8XNaAIdaMgRaRMMa8WNaAIdlaeIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8Pa8JcdtfhOa8Ra8AcltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbkaR:lgRa81aRa819DEaRa9qEhRka80a8SMh80aBaRMhBxdkaXaCfydbgCaLSmbaHaYcdtfydbh8Aindndna8EaCcdtgQfydbgecuSmbaHaecdtfydba8ASmekdna8FaQfydbgecuSmbaHaecdtfydba8ASmekaYhekagaCc8S2fgAIdwa8Kaecx2fgOIdwg8WNaAIdzaOIdbg8XNaAIdaMgRaRMMa8WNaAIdlaOIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8Paeaa2cdtfhOa8RaCaa2cltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbka80aR:lgRa81aRa819DEaRa9qEMh80aXaQfydbgCaL9hmbkkdna5aYfRbbgeciSmbaecl9hmeka8MTmbaXaYcdtfydbgCaYSmbindndna8EaCcdtgQfydbgecuSmbaHaecdtfydba8JSmekdna8FaQfydbgecuSmbaHaecdtfydba8JSmekaLhekagaCc8S2fgAIdwa8Kaecx2fgOIdwg8WNaAIdzaOIdbg8XNaAIdaMgRaRMMa8WNaAIdlaOIdlg8YNaAIdCa8WNaAId3MgRaRMMa8YNaAIdba8XNaAIdxa8YNaAIdKMgRaRMMa8XNaAId8KMMMhRa8Paeaa2cdtfhOa8RaCaa2cltfheaAIdyh81aahAinaOIdbg8Va8Va81NaecxfIdba8WaecwfIdbNa8XaeIdbNa8YaeclfIdbNMMMg8Va8VM:tNaRMhRaOclfhOaeczfheaAcufgAmbkaBaR:lgRa81aRa819DEaRa9qEMhBaXaQfydbgCaY9hmbkkahaBa80aBa809DgeEUdwahaLaYaea8Mcb9hGgeEBdlahaYaLaeEBdbaDcefgDa39hmbkascjdfcbcj;qbz:xjjjb8Aa9shea3hOinascjdfaeydbcA4cF8FGgAcFAaAcFA6EcdtfgAaAydbcefBdbaecxfheaOcufgOmbkcbhecbhOinascjdfaefgAydbhCaAaOBdbaCaOfhOaeclfgecj;qb9hmbkcbhea9shOinascjdfaOydbcA4cF8FGgAcFAaAcFA6EcdtfgAaAydbgAcefBdba9maAcdtfaeBdbaOcxfhOa3aecefge9hmbkadak9RgAci9Uh9udnalTmbcbhea9nhOinaOaeBdbaOclfhOalaecefge9hmbkkcbh9va9ocbalz:xjjjbh9caAcO9Uh9wa9uce4h9tcbh8Lcbh8Mdnina0a9ma8Mcdtfydbcx2fg8JIdwgRa879Emea8La9u9pmeJFFuuh8Vdna9ta39pmba0a9ma9tcdtfydbcx2fIdwJbb;aZNh8VkdnaRa8V9ETmbaRaU9ETmba8La9w0mdkdna9caHa8JydlgDcdtg9xfg8AydbgAfg9yRbba9caHa8Jydbghcdtg9zfydbgefg9ARbbVmba5ahfRbbh9BdndnaKaecdtfgOclfydbgCaOydbgOSmbaCaO9RhCa8KaAcx2fhLa8Kaecx2fhYaEaOcitfheindna9naeydbcdtfydbgOaASmba9naeclfydbcdtfydbgQaASmbaOaQSmba8KaQcx2fgQIdba8KaOcx2fgOIdbg8W:tgRaYIdlaOIdlg8X:tg80NaQIdla8X:tg8VaYIdba8W:tgBN:tg8YaRaLIdla8X:tg8SNa8VaLIdba8W:tg8UN:tg8XNa8VaYIdwaOIdwg81:tg8ZNaQIdwa81:tg8Wa80N:tg80a8VaLIdwa81:tg83Na8Wa8SN:tg8VNa8WaBNaRa8ZN:tg81a8Wa8UNaRa83N:tgRNMMa8Ya8YNa80a80Na81a81NMMa8Xa8XNa8Va8VNaRaRNMMN:rJbbj8:N9FmikaecwfheaCcufgCmbkkdndna9Bc99fcFeGce0mba9na9zfaDBdbaXa9zfydbgeahSmeina8AydbhAdndna8EaecdtgOfydbgecuSmbaHaecdtfydbaASmekdna8FaOfydbgecuSmbaHaecdtfydbaASmekaDheka9naOfaeBdbaXaOfydbgeah9hmbxdkkdndna9BcFeGcdSmbaDhexekdna8Fa8Ea8Ea9zfydbaDSEaXa9zfydbghcdtfydbgecu9hmbaXa9xfydbheka9na9zfaDBdbka9nahcdtfaeBdbka9Ace86bba9yce86bba8JIdwgRaUaUaR9DEhUa9vcefh9vcecda9BcFeGceSEa8Lfh8Lxeka9tcefh9tka8Mcefg8Ma39hmbkka9vTmddnalTmbcbhLcbhhindna9nahcdtgefydbgAahSmbaHaAcdtfydbh8AdnahaHaefydb9hg8JmbaIa8Ac8S2fgeaIahc8S2fgOIdbaeIdbMUdbaeaOIdlaeIdlMUdlaeaOIdwaeIdwMUdwaeaOIdxaeIdxMUdxaeaOIdzaeIdzMUdzaeaOIdCaeIdCMUdCaeaOIdKaeIdKMUdKaeaOId3aeId3MUd3aeaOIdaaeIdaMUdaaeaOId8KaeId8KMUd8KaeaOIdyaeIdyMUdya8NTmba8Na8Acltfgea8NahcltfgOIdbaeIdbMUdbaeaOIdlaeIdlMUdlaeaOIdwaeIdwMUdwaeaOIdxaeIdxMUdxkaaTmbagaAc8S2fgeagahc8S2g8MfgOIdbaeIdbMUdbaeaOIdlaeIdlMUdlaeaOIdwaeIdwMUdwaeaOIdxaeIdxMUdxaeaOIdzaeIdzMUdzaeaOIdCaeIdCMUdCaeaOIdKaeIdKMUdKaeaOId3aeId3MUd3aeaOIdaaeIdaMUdaaeaOId8KaeId8KMUd8KaeaOIdyaeIdyMUdya9raA2hYa8RhOaahCinaOaYfgeaOaLfgAIdbaeIdbMUdbaeclfgQaAclfIdbaQIdbMUdbaecwfgQaAcwfIdbaQIdbMUdbaecxfgeaAcxfIdbaeIdbMUdbaOczfhOaCcufgCmbka8JmbJbbbbJbbjZaIa8MfgeIdygR:vaRJbbbb9BEaeIdwa8Ka8Acx2fgOIdwgRNaeIdzaOIdbg8VNaeIdaMg8Wa8WMMaRNaeIdlaOIdlg8WNaeIdCaRNaeId3MgRaRMMa8WNaeIdba8VNaeIdxa8WNaeIdKMgRaRMMa8VNaeId8KMMM:lNgRa85a85aR9DEh85kaLa9rfhLahcefghal9hmbkcbhOa8EheindnaeydbgAcuSmbdnaOa9naAcdtgCfydbgA9hmbcuhAa8EaCfydbgCcuSmba9naCcdtfydbhAkaeaABdbkaeclfhealaOcefgO9hmbkcbhOa8FheindnaeydbgAcuSmbdnaOa9naAcdtgCfydbgA9hmbcuhAa8FaCfydbgCcuSmba9naCcdtfydbhAkaeaABdbkaeclfhealaOcefgO9hmbkka85aUaaEh85cbhOabhecbhAindnaHa9naeydbcdtfydbgLcdtfydbgCaHa9naeclfydbcdtfydbgYcdtfydbgQSmbaCaHa9naecwfydbcdtfydbg8AcdtfydbghSmbaQahSmbabaOcdtfgCaLBdbaCcwfa8ABdbaCclfaYBdbaOcifhOkaecxfheaAcifgAad6mbkdndnaSmbaOhdxekdnaOak0mbaOhdxekdna86a859FmbaOhdxekJFFuuh86cbhdabhecbhAindna9ia6aeydbgCcdtfydbcdtfIdbgRa859ETmbaeclf8Pdbh9CabadcdtfgQaCBdbaQclfa9C83dbaRa86a86aR9EEh86adcifhdkaecxfheaAcifgAaO6mbkkadak0mbxdkkascNefabadalaHz:cjjjbkdndnadak0mbadhYxekdnaSmbadhYxekdna86a879FmbadhYxekcehQina86Jbb;aZNgRa87aRa879DEh8WJbbbbhRdna9hTmba9ihea9hhOinaeIdbg8VaRa8Va8W9FEaRa8VaR9EEhRaeclfheaOcufgOmbkkJFFuuh86cbhYabhecbhOindna9ia6aeydbgAcdtfydbcdtfIdbg8Va8W9ETmbaeclf8Pdbh9CabaYcdtfgCaABdbaCclfa9C83dba8Va86a86a8V9EEh86aYcifhYkaecxfheaOcifgOad6mbkdnaQaYad9hVceGmbadhYxdkaRaUaUaR9DEhUaYak9nmecbhQaYhda86a879FmbkkdnamcjjjjdGTmba9ocbalz:xjjjbh8AdnaYTmbabheaYhOina8AaeydbgAfce86bba8AaHaAcdtfydbfce86bbaeclfheaOcufgOmbkkascNefabaYalaHz:cjjjbdndnalTmbcbhCindna8AaCfRbbTmbdna5aCfRbbPlbeebekdnaHaCcdtgLfydbgeaCSmba8KaCcx2fgOa8Kaecx2fgeydwBdwaOae8Pdb83dbxekaIaCc8S2fgQIdygnanJL:3;rUNgRMh87aQIdwgxaRMh8SaQIdlg9DaRMh8UaQIdbg9EaRMh81aQIdag9FaRa8KaCcx2fg8JIdwg88N:th8ZaQId3g9GaRa8JIdlg89N:th83aQIdKg9Ha8JIdbg8:aRN:th80JbbbbhZaQIdCg9IJbbbbMh85aQIdzg9JJbbbbMhBaQIdxg9KJbbbbMh86dndnaaTmbaChAinJbbbba87agaAc8S2fgOIdygR:vaRJbbbb9BEhRa8RaAaa2cltfheaOIdaa87Na8ZMh8ZaOId3a87Na83Mh83aOIdKa87Na80Mh80aOIdCa87Na85Mh85aOIdza87NaBMhBaOIdxa87Na86Mh86aOIdwa87Na8SMh8SaOIdla87Na8UMh8UaOIdba87Na81Mh81aahOina8ZaecwfIdbg8VaecxfIdbg8YNaRN:th8Za83aeclfIdbg8Wa8YNaRN:th83a85a8Wa8VNaRN:th85a81aeIdbg8Xa8XNaRN:th81a80a8Xa8YNaRN:th80aBa8Xa8VNaRN:thBa86a8Xa8WNaRN:th86a8Sa8Va8VNaRN:th8Sa8Ua8Wa8WNaRN:th8UaeczfheaOcufgOmbkaXaAcdtfydbgAaC9hmbka8NTmba8NaCcltfgeIdxhTaeIdwhcaeIdlhJaeIdbhRxekJbbbbhTJbbbbhcJbbbbhJJbbbbhRkaBa81:vg8Wa80Na8Z:ta85aBa86a81:vg8VN:tg8Za8Ua86a8VN:tg8Y:vg8Xa8Va80Na83:tg8UN:th83acaRa8WN:taJaRa8VN:tg86a8XN:tg85a8SaBa8WN:ta8Za8XN:tgB:vg8S:mh8Za86a8Y:vgc:mhJdnJbbbbaRaRa81:vg9eN:ta86acN:ta85a8SN:tg86:la87J:983:g81NgR9ETmba8Za83NaJa8UNa9ea80NaT:tMMa86:vhZka81:laR9ETmba8Y:laR9ETmbaB:laR9ETmba9e:maZNa8W:ma8ZaZNa83aB:vMgBNa8V:maJaZNa8X:maBNa8Ua8Y:vMMg85Na80:ma81:vMMMh87aKaLfgeclfydbgOaeydbge9RhhaEaecitfhLJbbbbhRdnaOaeSg8MmbJbbbbhRaLheahhAina8Kaeclfydbcx2fgOIdwa88:tg8Va8VNaOIdba8::tg8Va8VNaOIdla89:tg8Va8VNMMg8Va8Kaeydbcx2fgOIdwa88:tg8Wa8WNaOIdba8::tg8Wa8WNaOIdla89:tg8Wa8WNMMg8WaRaRa8W9DEgRaRa8V9DEhRaecwfheaAcufgAmbkaR:rgRaRNhRkaBa88:tg8Va8VNa87a8::tg8Va8VNa85a89:tg8Va8VNMMaR9EmbaQId8KhZdna8Mmbina8KaLclfydbcx2fgeIdba8KaLydbcx2fgOIdbg8W:tgRa89aOIdlg8X:tg80NaeIdla8X:tg8Va8:a8W:tg86N:tg8YaRa85a8X:tg8SNa8Va87a8W:tg8UN:tg8XNa8Va88aOIdwg81:tg8ZNaeIdwa81:tg8Wa80N:tg80a8VaBa81:tg83Na8Wa8SN:tg8VNa8Wa86NaRa8ZN:tg81a8Wa8UNaRa83N:tgRNMMa8Ya8YNa80a80Na81a81NMMa8Xa8XNa8Va8VNaRaRNMMN:rJbbj8:N9FmdaLcwfhLahcufghmbkkJbbbbJbbjZan:vanJbbbb9BEgRaxaBNa9Ja87Na9FMg8Va8VMMaBNa9Da85Na9IaBNa9GMg8Va8VMMa85Na9Ea87Na9Ka85Na9HMg8Va8VMMa87NaZMMM:lNaRaxa88Na9Ja8:Na9FMg8Va8VMMa88Na9Da89Na9Ia88Na9GMg8Va8VMMa89Na9Ea8:Na9Ka89Na9HMg8Va8VMMa8:NaZMMM:lNJbb;aZNJ:983:g81M9Emba8JaBUdwa8Ja85Udla8Ja87UdbkaCcefgCal9hmbkdnaambcbhaxdkcbhQindna8AaQfRbbTmbaHaQcdtgefydbaQ9hmba5aQfhhaXaefh8Ja8KaQcx2fhAa8PaQaa2cdtfh8McbhEincuhCdnahRbbc99fcFeGce0mbaQhCa8JydbgeaQSmba8PaEcdtgOfhLa8MaOfIdbhRaQhCinaChOcuhCdnaLaeaa2cdtfIdbaR9CmbaOcuSmbaOhCagaec8S2fIdyagaOc8S2fIdy9ETmbaehCkaXaecdtfydbgeaQ9hmbkka8PaEcdtfhLa8RaEcltfhKaQheinaLaeaa2cdtfJbbbbJbbjZagaeaCaCcuSEgOc8S2fIdygR:vaRJbbbb9BEaKaOaa2cltfgOIdwaAIdwNaOIdbaAIdbNaOIdlaAIdlNMMaOIdxMNUdbaXaecdtfydbgeaQ9hmbkaEcefgEaa9hmbkkaQcefgQal9hmbxdkkaambcbhakaiavaoarawaaala8Ka8Pazasayasc1efa5a8Aaqz:hjjjbkdnamcjjjjlGTmbazmbaYTmbabhecbhLina5aeydbgAfRbbc3thQaecwfgXydbhHcjjjj94hCdna8EaAcdtgEfydbaeclfgKydbgOSmbcjjjj94cba8FaOcdtfydbaASEhCkaeaQaCVaAVBdba5aOfRbbc3thacjjjj94hCcjjjj94hQdna8EaOcdtfydbaHSmbcjjjj94cba8FaHcdtfydbaOSEhQkaKaaaQVaOVBdba5aHfRbbc3thOdna8EaHcdtfydbaASmbcjjjj94cba8FaEfydbaHSEhCkaXaOaCVaHVBdbaecxfheaLcifgLaY6mbkkdnazTmbaYTmbaYheinabazabydbcdtfydbBdbabclfhbaecufgembkkdnaPTmbaPa9paU:rNUdbkdnasyd;8egHTmbaHcdtasc:Ceffc98fheinaeydbcbyd;C:L:cjbH:bjjjbbaec98fheaHcufgHmbkkascj;sbf8KjjjjbaYk;Yieouabydlhvabydbclfcbaicdtz:xjjjbhoadci9UhrdnadTmbdnalTmbaehwadhDinaoalawydbcdtfydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbxdkkaehwadhDinaoawydbcdtfgqaqydbcefBdbawclfhwaDcufgDmbkkdnaiTmbcbhDaohwinawydbhqawaDBdbawclfhwaqaDfhDaicufgimbkkdnadci6mbinaecwfydbhwaeclfydbhDaeydbhidnalTmbalawcdtfydbhwalaDcdtfydbhDalaicdtfydbhikavaoaicdtfgqydbcitfaDBdbavaqydbcitfawBdlaqaqydbcefBdbavaoaDcdtfgqydbcitfawBdbavaqydbcitfaiBdlaqaqydbcefBdbavaoawcdtfgwydbcitfaiBdbavawydbcitfaDBdlawawydbcefBdbaecxfhearcufgrmbkkabydbcbBdbk:todDue99aicd4aifhrcehwinawgDcethwaDar6mbkcuaDcdtgraDcFFFFi0Ecbyd;y:L:cjbHjjjjbbhwaoaoyd9GgqcefBd9GaoaqcdtfawBdbawcFearz:xjjjbhkdnaiTmbalcd4hlaDcufhxcbhminamhDdnavTmbavamcdtfydbhDkcbadaDal2cdtfgDydlgwawcjjjj94SEgwcH4aw7c:F:b:DD2cbaDydbgwawcjjjj94SEgwcH4aw7c;D;O:B8J27cbaDydwgDaDcjjjj94SEgDcH4aD7c:3F;N8N27axGhwamcdthPdndndnavTmbakawcdtfgrydbgDcuSmeadavaPfydbal2cdtfgsIdbhzcehqinaqhrdnadavaDcdtfydbal2cdtfgqIdbaz9CmbaqIdlasIdl9CmbaqIdwasIdw9BmlkarcefhqakawarfaxGgwcdtfgrydbgDcu9hmbxdkkakawcdtfgrydbgDcuSmbadamal2cdtfgsIdbhzcehqinaqhrdnadaDal2cdtfgqIdbaz9CmbaqIdlasIdl9CmbaqIdwasIdw9BmikarcefhqakawarfaxGgwcdtfgrydbgDcu9hmbkkaramBdbamhDkabaPfaDBdbamcefgmai9hmbkkakcbyd;C:L:cjbH:bjjjbbaoaoyd9GcufBd9GdnaeTmbaiTmbcbhDaehwinawaDBdbawclfhwaiaDcefgD9hmbkcbhDaehwindnaDabydbgrSmbawaearcdtfgrydbBdbaraDBdbkabclfhbawclfhwaiaDcefgD9hmbkkk;:odvuv998Jjjjjbca9Rgocbyd1:G:cjbBdKaocb8Pdj:G:cjb83izaocbydN:G:cjbBdwaocb8Pd:m:G:cjb83ibdnadTmbaicd4hrdnabmbdnalTmbcbhwinaealawcdtfydbar2cdtfhDcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkawcefgwad9hmbxikkarcdthwcbhDincbhiinaoczfaifgqaeaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkaeawfheaDcefgDad9hmbxdkkdnalTmbcbhwinabawcx2fgiaealawcdtfydbar2cdtfgDIdbUdbaiaDIdlUdlaiaDIdwUdwcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkawcefgwad9hmbxdkkarcdthlcbhwaehDinabawcx2fgiaeawar2cdtfgqIdbUdbaiaqIdlUdlaiaqIdwUdwcbhiinaoczfaifgqaDaifIdbgkaqIdbgxaxak9EEUdbaoaifgqakaqIdbgxaxak9DEUdbaiclfgicx9hmbkaDalfhDawcefgwad9hmbkkJbbbbaoIdbaoIdzgx:tgkakJbbbb9DEgkaoIdlaoIdCgm:tgPaPak9DEgkaoIdwaoIdKgP:tgsasak9DEhsdnabTmbadTmbJbbbbJbbjZas:vasJbbbb9BEhkinabakabIdbax:tNUdbabclfgoakaoIdbam:tNUdbabcwfgoakaoIdbaP:tNUdbabcxfhbadcufgdmbkkdnavTmbavaPUdwavamUdlavaxUdbkask:WlewudnaeTmbcbhvabhoinaoavBdbaoclfhoaeavcefgv9hmbkkdnaiTmbcbhrinadarcdtfhwcbhDinalawaDcdtgvyd:G:G:cjbcdtfydbcdtfydbhodnalawavfydbcdtfydbgqabaqcdtfgkydbgvSmbinakabavgqcdtfgxydbgvBdbaxhkaqav9hmbkkdnaoabaocdtfgkydbgvSmbinakabavgocdtfgxydbgvBdbaxhkaoav9hmbkkdnaqaoSmbabaqaoaqao0Ecdtfaqaoaqao6EBdbkaDcefgDci9hmbkarcifgrai6mbkkdnaembcbskcbhxindnalaxcdtgvfydbax9hmbaxhodnaxabavfgDydbgvSmbaDhqinaqabavgocdtfgkydbgvBdbakhqaoav9hmbkkaDaoBdbkaxcefgxae9hmbkcbhkabhvcbhoindndnaoalydbgq9hmbdnaoavydbgq9hmbavakBdbakcefhkxdkavabaqcdtfydbBdbxekavabaqcdtfydbBdbkalclfhlavclfhvaeaocefgo9hmbkakk;jiilud99euabcbaecltz:xjjjbhvdnalTmbadhoaihralhwinarcwfIdbhDarclfIdbhqavaoydbcltfgkarIdbakIdbMUdbakaqakIdlMUdlakaDakIdwMUdwakakIdxJbbjZMUdxaoclfhoarcxfhrawcufgwmbkkdnaeTmbavhkaehrinakcxfgoIdbhDaocbBdbakakIdbJbbbbJbbjZaD:vaDJbbbb9BEgDNUdbakclfgoaDaoIdbNUdbakcwfgoaDaoIdbNUdbakczfhkarcufgrmbkkdnalTmbinavadydbcltfgkaicwfIdbakIdw:tgDaDNaiIdbakIdb:tgDaDNaiclfIdbakIdl:tgDaDNMMgDakIdxgqaqaD9DEUdxadclfhdaicxfhialcufglmbkkdnaeTmbavcxfhkinabakIdbUdbakczfhkabclfhbaecufgembkkk:moerudnaoTmbaecd4hzdnavTmbaicd4hHavcdthOcbhAindnaPaAfRbbTmbaAhednaDTmbaDaAcdtfydbhekdnasTmbasaefRbbceGmekdnamaAfRbbcvSmbabaeaz2cdtfgiaraAcx2fgCIdbakNaxIdbMUdbaiaCIdlakNaxIdlMUdlaiaCIdwakNaxIdwMUdwkadaeaH2cdtfhXaqheawhiavhCinaXaeydbcdtgQfaiIdbalaQfIdb:vUdbaeclfheaiclfhiaCcufgCmbkkawaOfhwaAcefgAao9hmbxdkkdnasmbcbheaDhiindnaPaefRbbTmbaehCdnaDTmbaiydbhCkamaefRbbcvSmbabaCaz2cdtfgCarIdbakNaxIdbMUdbaCarclfIdbakNaxIdlMUdlaCarcwfIdbakNaxIdwMUdwkaiclfhiarcxfhraoaecefge9hmbxdkkdnaDTmbindnaPRbbTmbasaDydbgefRbbceGmbamRbbcvSmbabaeaz2cdtfgearIdbakNaxIdbMUdbaearclfIdbakNaxIdlMUdlaearcwfIdbakNaxIdwMUdwkaPcefhPaDclfhDamcefhmarcxfhraocufgombxdkkazcdthicbheindnaPaefRbbTmbasaefRbbceGmbamaefRbbcvSmbabarIdbakNaxIdbMUdbabclfarclfIdbakNaxIdlMUdbabcwfarcwfIdbakNaxIdwMUdbkarcxfhrabaifhbaoaecefge9hmbkkk8MbabaeadaialavcbcbcbcbcbaoarawaDz:bjjjbk8MbabaeadaialavaoarawaDaqakaxamaPz:bjjjbkRbababaeadaialavaoarawaDaqakaxcjjjjdVamz:bjjjbk:vgoque99due99duq998Jjjjjbc;Wb9Rgq8Kjjjjbcbhkaqcxfcbc;Kbz:xjjjb8Aaqcualcx2alc;v:Q;v:Qe0Ecbyd;y:L:cjbHjjjjbbgxBdxaqceBd2axaialavcbcbz:ejjjb8AaqcualcdtalcFFFFi0Egmcbyd;y:L:cjbHjjjjbbgiBdzaqcdBd2dndnJFF959eJbbjZawJbbjZawJbbjZ9DE:vawJ9VO:d869DEgw:lJbbb9p9DTmbaw:OhPxekcjjjj94hPkadci9Uhsarco9UhzdndnaombaPcd9imekdnalTmbaPcuf:YhwdnaoTmbcbhvaihHaxhOindndnaoavfRbbceGTmbavcjjjjlVhAxekdndnaOclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcqthAdndnaOcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXVhAdndnaOIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXcCtVhAkaHaABdbaHclfhHaOcxfhOalavcefgv9hmbxdkkaxhvaihOalhHindndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcCthAdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqtaAVhAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaOaAaXVBdbavcxfhvaOclfhOaHcufgHmbkkadTmbcbhkaehvcbhOinakaiavclfydbcdtfydbgHaiavcwfydbcdtfydbgA9haiavydbcdtfydbgXaH9haXaA9hGGfhkavcxfhvaOcifgOad6mbkkarci9UhQdndnaz:Z:rJbbbZMgw:lJbbb9p9DTmbaw:Ohvxekcjjjj94hvkaQ:ZhLcbhKc:bwhzdninakaQ9pmeazaP9Rcd9imeavazcufgOavaO9iEaPcefavaP9kEhYdnalTmbaYcuf:YhwdnaoTmbcbhOaihHaxhvindndnaoaOfRbbceGTmbaOcjjjjlVhAxekdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcqthAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXVhAdndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaAaXcCtVhAkaHaABdbaHclfhHavcxfhvalaOcefgO9hmbxdkkaxhvaihOalhHindndnavIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhAxekcjjjj94hAkaAcCthAdndnavclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqtaAVhAdndnavcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaOaAaXVBdbavcxfhvaOclfhOaHcufgHmbkkcbhOdnadTmbaehvcbhHinaOaiavclfydbcdtfydbgAaiavcwfydbcdtfydbgX9haiavydbcdtfydbgraA9haraX9hGGfhOavcxfhvaHcifgHad6mbkkdnas:ZgCaL:taY:Ygwaz:Y:tg8ANak:ZgEaO:Zg3:tNaEaL:tawaP:Y:tg5Na3aC:tNMg8EJbbbb9BmbaCaE:ta5a8Aa3aL:tNNNa8E:vawMhwkdndnaOaQ0mbaOhkaYhPxekaOhsaYhzkdndnaKcl0mbdnawJbbbZMgw:lJbbb9p9DTmbaw:Ohvxdkcjjjj94hvxekaPazfcd9ThvkaKcefgKcs9hmbkkdndndnakmbJbbjZhwcbhOcdhvaDmexdkalcd4alfhHcehOinaOgvcethOavaH6mbkaqcuavcdtavcFFFFi0Ecbyd;y:L:cjbHjjjjbbgYBdCaqciBd2aqamcbyd;y:L:cjbHjjjjbbgzBdKaqclBd2dnalTmbaPcuf:YhwdnaoTmbcbhOaihAaxhHindndnaoaOfRbbceGTmbaOcjjjjlVhXxekdndnaHclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcqthXdndnaHcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaXarVhXdndnaHIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaXarcCtVhXkaAaXBdbaAclfhAaHcxfhHalaOcefgO9hmbxdkkaxhOaihHalhAindndnaOIdbawNJbbbZMgC:lJbbb9p9DTmbaC:OhXxekcjjjj94hXkaXcCthXdndnaOclfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkarcqtaXVhXdndnaOcwfIdbawNJbbbZMgC:lJbbb9p9DTmbaC:Ohrxekcjjjj94hrkaHaXarVBdbaOcxfhOaHclfhHaAcufgAmbkkaqcuaYavazaialz:mjjjbgXc8S2gvaXc;D;O;f8U0Ecbyd;y:L:cjbHjjjjbbgiBd3aqcvBd2aicbavz:xjjjbhOdnadTmbcbhraehiinaxaiclfydbgocx2fgvIdbaxaiydbgPcx2fgHIdbg3:tgCaxaicwfydbgYcx2fgAIdlaHIdlg8A:tgwNavIdla8A:tgEaAIdba3:tg8EN:tgLaLNaEaAIdwaHIdwg5:tg8FNavIdwa5:tgEawN:tgwawNaEa8ENaCa8FN:tgCaCNMMg8E:rhEJbbnnJbbjZazaPcdtfydbgvazaocdtfydbgASavazaYcdtfydbgoSGgHEh8Fdna8EJbbbb9ETmbaLaE:vhLaCaE:vhCawaE:vhwkaOavc8S2fgvavIdbawa8FaE:rNgEawNNg8FMUdbavaCaEaCNgaNghavIdlMUdlavaLaEaLNg8ENggavIdwMUdwavawaaNgaavIdxMUdxava8EawNg8JavIdzMUdzavaCa8ENg8EavIdCMUdCavawaEaLa5Nawa3Na8AaCNMM:mg8ANg3NgwavIdKMUdKavaCa3NgCavId3MUd3avaLa3NgLavIdaMUdaava3a8ANg3avId8KMUd8KavaEavIdyMUdydnaHmbaOaAc8S2fgva8FavIdbMUdbavahavIdlMUdlavagavIdwMUdwavaaavIdxMUdxava8JavIdzMUdzava8EavIdCMUdCavawavIdKMUdKavaCavId3MUd3avaLavIdaMUdaava3avId8KMUd8KavaEavIdyMUdyaOaoc8S2fgva8FavIdbMUdbavahavIdlMUdlavagavIdwMUdwavaaavIdxMUdxava8JavIdzMUdzava8EavIdCMUdCavawavIdKMUdKavaCavId3MUd3avaLavIdaMUdaava3avId8KMUd8KavaEavIdyMUdykaicxfhiarcifgrad6mbkkcbhAaqcuaXcdtgvaXcFFFFi0Egicbyd;y:L:cjbHjjjjbbgHBdaaqcoBd2aqaicbyd;y:L:cjbHjjjjbbgiBd8KaqcrBd2aHcFeavz:xjjjbhPdnalTmbazhHinJbbbbJbbjZaOaHydbgrc8S2fgvIdygw:vawJbbbb9BEavIdwaxcwfIdbgwNavIdzaxIdbgCNavIdaMgLaLMMawNavIdlaxclfIdbgLNavIdCawNavId3MgwawMMaLNavIdbaCNavIdxaLNavIdKMgwawMMaCNavId8KMMM:lNhwdndnaParcdtgvfgrydbcuSmbaiavfIdbaw9ETmekaraABdbaiavfawUdbkaHclfhHaxcxfhxalaAcefgA9hmbkkdndnaXmbJbbbbhwxekJbbbbhwinaiIdbgCawawaC9DEhwaiclfhiaXcufgXmbkaw:rhwkakcd4akfhOcehiinaigvcethiavaO6mbkcbhOaqcuavcdtgiavcFFFFi0Ecbyd;y:L:cjbHjjjjbbgHBdyaHcFeaiz:xjjjbhXdnadTmbavcufhrcbhkcbhxindnazaeaxcdtfgvydbcdtfydbgiazavclfydbcdtfydbgOSmbaiazavcwfydbcdtfydbgvSmbaOavSmbaPavcdtfydbhAdndnaPaOcdtfydbgvaPaicdtfydbgi9pmbavaA9pmbaAhlaihoavhAxekdnaAai9pmbaAav9pmbaihlavhoxekavhlaAhoaihAkabakcx2fgvaABdbavcwfaoBdbavclfalBdbdnaXaoc:3F;N8N2alc:F:b:DD27aAc;D;O:B8J27arGgOcdtfgvydbgicuSmbcehHinaHhvdnabaicx2fgiydbaA9hmbaiydlal9hmbaiydwaoSmikavcefhHaXaOavfarGgOcdtfgvydbgicu9hmbkkavakBdbakcefhkkaxcifgxad6mbkakci2hOkcwhvaDTmekaDawUdbkavcdthvaqcxfc98fhiinaiavfydbcbyd;C:L:cjbH:bjjjbbavc98fgvmbkaqc;Wbf8KjjjjbaOk:0iewuabcFeaecdtz:xjjjbhbdnalmbcbskaecufhvdndnaiTmbcbhocbhrindndndnabaiarcdtgwfydbgDcm4aD7c:v;t;h;Ev2gecs4ae7avGgqcdtfgkydbgxcuSmbceheinaiaxcdtgxfydbaDSmdaqaefhxaecefheabaxavGgqcdtfgkydbgxcu9hmbkkakarBdbaoheaocefhoxekadaxfydbhekadawfaeBdbarcefgral9hmbxdkkcbhocbhDindnabaDcm4aD7c:v;t;h;Ev2gecs4ae7avGgqcdtfgkydbgxcuSmbaxaDSmbceheinabaqaefavGgqcdtfgkydbgxcuSmeaecefheaxaD9hmbkkdndnaxcu9hmbakaDBdbaoheaocefhoxekadaxcdtfydbhekadaDcdtfaeBdbaDcefgDal9hmbkkaok:3ldrue9:8Jjjjjbc;Wb9Rgr8Kjjjjbcbhwarcxfcbc;Kbz:xjjjb8AdnabaeSmbabaeadcdtz:wjjjb8AkarcualcdtalcFFFFi0EgDcbyd;y:L:cjbHjjjjbbgqBdxarceBd2aqcbaialavcbarcxfz:djjjbcualcx2alc;v:Q;v:Qe0Ecbyd;y:L:cjbHjjjjbbhkarcxfaryd2gxcdtfakBdbaraxcefgmBd2akaialavcbcbz:ejjjb8AarcxfamcdtfaDcbyd;y:L:cjbHjjjjbbgiBdbaraxcdfgvBd2arcxfavcdtfcuaialaeadaqz:fjjjbgecltaecjjjjiGEcbyd;y:L:cjbHjjjjbbgqBdbaqaeaiakalz:gjjjbaxcifhkdnadTmbaoaoNhocbhwabhlcbheindnaqaialydbgvcdtfydbcdtfIdbao9ETmbalclf8PdbhPabawcdtfgDavBdbaDclfaP83dbawcifhwkalcxfhlaecifgead6mbkkdnakTmbaxcdtarcxffcwfhlinalydbcbyd;C:L:cjbH:bjjjbbalc98fhlakcufgkmbkkarc;Wbf8Kjjjjbawk;lOoDud99oue99vuv998Jjjjjbc;Wb9Rgw8KjjjjbdndnarmbcbhDxekawcxfcbc;Kbz:xjjjb8Aawcuadcx2adc;v:Q;v:Qe0Ecbyd;y:L:cjbHjjjjbbgqBdxawceBd2aqaeadaicbcbz:ejjjb8AawcuadcdtadcFFFFi0Egkcbyd;y:L:cjbHjjjjbbgxBdzawcdBd2adcd4adfhecehiinaigmcethiamae6mbkcbhPawcuamcdtgsamcFFFFi0Ecbyd;y:L:cjbHjjjjbbgzBdCawciBd2dndnar:ZgH:rJbbbZMgO:lJbbb9p9DTmbaO:Ohixekcjjjj94hikamcufhAc:bwhCcbhXadhQcbhLinaiaCcufgeaiae9iEaPcefaiaP9kEhDdndnadTmbaDcuf:YhOaqhiaxheadhKindndnaiIdbaONJbbbZMgY:lJbbb9p9DTmbaY:Oh8Axekcjjjj94h8Aka8AcCth8AdndnaiclfIdbaONJbbbZMgY:lJbbb9p9DTmbaY:OhExekcjjjj94hEkaEcqta8AVh8AdndnaicwfIdbaONJbbbZMgY:lJbbb9p9DTmbaY:OhExekcjjjj94hEkaea8AaEVBdbaicxfhiaeclfheaKcufgKmbkazcFeasz:xjjjbh3cbh5cbh8Eindna3axa8Ecdtfydbg8Acm4a8A7c:v;t;h;Ev2gics4ai7aAGgKcdtfgEydbgecuSmbaea8ASmbcehiina3aKaifaAGgKcdtfgEydbgecuSmeaicefhiaea8A9hmbkkaEa8ABdba5aecuSfh5a8Ecefg8Ead9hmbxdkkazcFeasz:xjjjb8Acbh5kdnaQ:ZgYaH:taD:YgOaC:Y:tg8FNaX:Zgaa5:Zgh:tNaaaH:taOaP:Y:tggNahaY:tNMg8JJbbbb9BmbaYaa:taga8FahaH:tNNNa8J:vaOMhOkaPaDa5ar0geEhPaXa5aeEhXdna5arSmbaDaCaeEgCaP9Rcd9imbdndnaLcl0mbdnaOJbbbZMgO:lJbbb9p9DTmbaO:Ohixdkcjjjj94hixekaPaCfcd9Thika5aQaeEhQaLcefgLcs9hmekkdndnaXmbcihicbhDxekawakcbyd;y:L:cjbHjjjjbbg8ABdKawclBd2aPcuf:YhYdnadTmbaqhiaxheadhKindndnaiIdbaYNJbbbZMgO:lJbbb9p9DTmbaO:OhExekcjjjj94hEkaEcCthEdndnaiclfIdbaYNJbbbZMgO:lJbbb9p9DTmbaO:Oh3xekcjjjj94h3ka3cqtaEVhEdndnaicwfIdbaYNJbbbZMgO:lJbbb9p9DTmbaO:Oh3xekcjjjj94h3kaeaEa3VBdbaicxfhiaeclfheaKcufgKmbkkawcuazama8Aaxadz:mjjjbgDc32giaDc;j:KM;jb0Ecbyd;y:L:cjbHjjjjbbgeBd3awcvBd2aecbaiz:xjjjbh3avcd4hxdnadTmbdnalTmbaxcdth8Ea8AhEaqhealhKadhAina3aEydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiaKIdbaiIdxMUdxaiaKclfIdbaiIdzMUdzaiaKcwfIdbaiIdCMUdCaiaiIdKJbbjZMUdKaEclfhEaecxfheaKa8EfhKaAcufgAmbxdkka8AhKaqheadhEina3aKydbc32fgiaeIdbaiIdbMUdbaiaeclfIdbaiIdlMUdlaiaecwfIdbaiIdwMUdwaiaiIdxJbbbbMUdxaiaiIdzJbbbbMUdzaiaiIdCJbbbbMUdCaiaiIdKJbbjZMUdKaKclfhKaecxfheaEcufgEmbkkdnaDTmba3hiaDheinaiaiIdbJbbbbJbbjZaicKfIdbgO:vaOJbbbb9BEgONUdbaiclfgKaOaKIdbNUdbaicwfgKaOaKIdbNUdbaicxfgKaOaKIdbNUdbaiczfgKaOaKIdbNUdbaicCfgKaOaKIdbNUdbaic3fhiaecufgembkkcbhEawcuaDcdtgCaDcFFFFi0Egicbyd;y:L:cjbHjjjjbbgeBdaawcoBd2awaicbyd;y:L:cjbHjjjjbbg8EBd8KaecFeaCz:xjjjbh5dnadTmbaoJbbjZJbbjZaY:vaPceSENgOaONhYaxcdthxalheinaYaecN:H:cjbalEgKIdwa3a8AydbgAc32fgiIdC:tgOaONaKIdbaiIdx:tgOaONaKIdlaiIdz:tgOaONMMNaqcwfIdbaiIdw:tgOaONaqIdbaiIdb:tgOaONaqclfIdbaiIdl:tgOaONMMMhOdndna5aAcdtgifgKydbcuSmba8EaifIdbaO9ETmekaKaEBdba8EaifaOUdbka8Aclfh8AaqcxfhqaeaxfheadaEcefgE9hmbkkaba5aCz:wjjjb8Acrhikaicdthiawcxfc98fheinaeaifydbcbyd;C:L:cjbH:bjjjbbaic98fgimbkkawc;Wbf8KjjjjbaDk:Pdidui99ducbhi8Jjjjjbca9Rglcbyd1:G:cjbBdKalcb8Pdj:G:cjb83izalcbydN:G:cjbBdwalcb8Pd:m:G:cjb83ibdndnaembJbbjFhvJbbjFhoJbbjFhrxekadcd4cdthwincbhdinalczfadfgDabadfIdbgvaDIdbgoaoav9EEUdbaladfgDavaDIdbgoaoav9DEUdbadclfgdcx9hmbkabawfhbaicefgiae9hmbkalIdwalIdK:thralIdlalIdC:thoalIdbalIdz:thvkJbbbbavavJbbbb9DEgvaoaoav9DEgvararav9DEk:H8Modui99lud99Aus998Jjjjjbcji9RgD8KjjjjbcbhqaDcxfcbc;Kbz:xjjjb8AaDcbBdwaD9cb83ibaDcbyd;i:L:cjbBd1eaDcb8Pd;a:L:cjb83ijeaDcbyd;u:L:cjbBd94aDcb8Pd;m:L:cjb83i9WdndnavmbJbbjFhkJbbjFhxJbbjFhmxekaocd4cdthPalhsincbhzinaDcjefazfgHasazfIdbgkaHIdbgxaxak9EEUdbaDc;WbfazfgHakaHIdbgxaxak9DEUdbazclfgzcx9hmbkasaPfhsaqcefgqav9hmbkaDId94aDId1e:thmaDIdtaDId:ee:thxaDId9WaDIdje:thkkJbbbbhOdnar:YgAJq;x8J88MaA:vJbbbbakakJbbbb9DEgkaxaxak9DEgkamamak9DENgxJbbbb9Bmbarc9:f:Yax:vhOkaDcCfhCaDcxfcxfhXcbhzinaDazfaDcjefazfIdbgkaxaDc;WbfazfIdbak:t:tJbbb:;NMUdbazclfgzcx9hmbkcbhQaDarar2gLar2gzcbyd;y:L:cjbHjjjjbbgHBdxaDceBd2aHcbazz:xjjjbgKcbcbadaialaoaraOaDawz:rjjjbcdhYaDcuaLcdtaLcFFFFi0Eg8Acbyd;y:L:cjbHjjjjbbgEBdzaDcdBd2aDcjefcbarz:xjjjb8Acbh3dnaLTmbdnarcb9kmbaKhzaEhHaLhsincbh3aHcbcuazaDcjefarz:AjjjbEBdbazarfhzaHclfhHascufgsmbxdkkaKhPcbh3cbhvindndnaKavar2faDcjefarz:AjjjbTmbcbhHaPhzarhsinazaHazRbbgqfgHcbaqE86bbazcefhzascufgsmbkaEavcdtfa3BdbaHa3fh3xekaEavcdtfcuBdbkaParfhPavcefgvaL9hmbkkdnabTmbaDcua3cotgza3cFFF8F0Ecbyd;y:L:cjbHjjjjbbgQBdCcihYaDciBd2aQcbazz:xjjjb8AaXhCkdnawceGmbaCa8Acbyd;y:L:cjbHjjjjbbg5BdbaDaYcefgzBd2aDcxfazcdtfaLcbyd;y:L:cjbHjjjjbbgzBdbaDaYcdfgYBd2azcbaLz:xjjjbh8EarcufhXdnarci9imbarc9:fhCararcef2aKfcefh8Aceh8Fina8Far2hPa8AhvcehqindnaEaqaPfcdtfydbcuSmbavhzaChHinazazRbbgscuasE86bbazcefhzaHcufgHmbkkavarfhvaqcefgqaX9hmbka8AaLfh8Aa8Fcefg8FaX9hmbkkarce9imbcbh8Acbhqcbhvina8EaqfhscbhzindnasazfgHRbbmbaHce86bba5a8AcdtfaqazfBdba8Acefh8Akarazcefgz9hmbkaqarfhqavcefgvar9hmbka8ATmbaKcefhaaKc9:fhharc9:fhgarci9ih8Jina8Ea5a8Acufg8Acdtfydbgvfcb86bbavar2hPdna8JmbaEavcdtfydbcuSmbaKaPfhHaghqindnaHcefgzRbbgscFe9hmbaHRbbmbcbhskazas86bbazhHaqcufgqmbkaharavcef2fhzaXhsindnazRbbgHcFe9hmbazcefRbbmbcbhHkazaH86bbazcufhzascufgsce9kmbkkaaaPfh8Kavavar9Ug8Lar29Rh8FcbhCindnaCceScuaCEa8Ffgzce9imbazaX9ombcuaCciSaCcdSEa8LfgHce9imbaHaX9ombaEaHar2azfg8McdtfydbcuSmba8Jmbaaa8Mar2fhzcbhqa8KhsaghvinazazRbbgHcbaHaHcFeSEasRbbEgP86bbascefhsazcefhzaPaH7aqVhqavcufgvmbkaqcFeGTmba8Ea8MfgzRbbmbazce86bba5a8Acdtfa8MBdba8Acefh8AkaCcefgCcl9hmbka8AmbkkdnaQTmbaKaEaQadaialaoaraOaDawz:rjjjba3TmbJbbjZaO:vhkawcjjjjlGhPdnawcdGTmbJbbnnaOaON:vh8NakJbbbZNhyaQhzinazczfgsIdbg8PazcCfIdbgx:vhmazcxfgqIdbgIax:vhAazcwfgvIdbg8Rax:vh8SakazydbgHcFrG:ZNhRakaHcq4cFrG:ZNh8UakaHcC4cFrG:ZNh8VdnaxJ:p;c;188Ng8WazcKfIdbMg8X:laxJ:983:g81Ngx9ETmba8Wazc3fIdbMazc8KfIdbg8Ya8Ya8X:vg8YN:tg8Z:lax9ETmba8WazcafIdbMazcyfIdbg8Wa8Wa8X:vg80N:tazc8SfIdba8Wa8YN:tg8Wa8Wa8Z:vg8WN:tg81:lax9ETmba8PJ:p;c;188NazcUfIdb:ta80a8RJ:p;c;188Nazc8WfIdb:tg8PN:ta8WaIJ:p;c;188Nazc80fIdb:ta8Ya8PN:tgIN:ta81:vgxam:tg8Ra8RNa8Pa8X:va8YaIa8Z:va8WaxN:tg8XN:ta80axN:tg8Wa8S:tg8Ya8YNa8XaA:tg8Ya8YNMMa8N9DTmbaxaRaxaR9EEgxakaRMgmaxam9DEhma8Xa8Ua8Xa8U9EEgxaka8UMgAaxaA9DEhAa8Wa8Va8Wa8V9EEgxaka8VMg8Saxa8S9DEh8SkdnaPTmbayaRMhmaya8UMhAaya8VMh8SkasamUdbaqaAUdbava8SUdbazc;abfhza3cufg3mbxdkkdnaPTmbakJbbbZNhxaQhzinazczfaxakazydbgHcFrG:ZNMUdbazcxfaxakaHcq4cFrG:ZNMUdbazcwfaxakaHcC4cFrG:ZNMUdbazc;abfhza3cufg3mbxdkkaQcCfhzinazc98fgHaHIdbazIdbgk:vUdbazc94fgHaHIdbak:vUdbazctfgHaHIdbak:vUdbazc;abfhza3cufg3mbkkcbhsdndnarcd9imbarcufh3aEarcdtfhadnabmbaKcefg8Mararcefgz2fh8JaKazfhba8MaLfh8Ecbhscbh8Kina8Kar2h8La8Mheabh8Aa8Eh8Fa8Jh5cbhXindnaEaXa8LfgqcdtgzfgHclfydbaHydbGaaazfgzydbGazclfydbGcuSmbclcbaKaqar2fgzarfRbbEazRbbcb9hVczcbazaLfgzRbbEVc;abcbazarfRbbEVhPaehza8AhHa8Fhqa5hva3hQindnaPclcbaHRbbEazRbbcb9hVczcbaqRbbEVc;abcbavRbbEVgPcetVgCTmbaCcFeSmbasaCRb;W;p:cjbfhskazcefhzaHcefhHaqcefhqavcefhvaQcufgQmbkkaearfhea8Aarfh8Aa8Farfh8Fa5arfh5aXcefgXa39hmbka8MaLfh8MabaLfhba8EaLfh8Ea8JaLfh8Ja8Kcefg8Ka39hmbxdkkJbbjZaO:vgkakJk;x8J88NNh8RawcdGh8EaDIdwhkaDIdlhxaDIdbhmcbhscbhPinaPar2h8KcbhvindnaEava8KfgqcdtgzfgHclfydbaHydbGaaazfgzydbGazclfydbGcuSmbcbh8AclcbaKaqar2fgYarfRbbEaYRbbcb9hVczcbaYaLfg8JRbbEVc;abcba8JarfRbbEVh8Lindna8LclcbaYa8Ag8Mcefg8AfgzarfRbbEazRbbcb9hVczcba8Ja8AfgzRbbEVc;abcbazarfRbbEVg8LcetVgCTmbaCcFeSmbcbhqdndndnaCRb;W;n:cjbcufPdebdka8ETmeaCcC2gz8Ve;W:L:cjbcltaz8Ve;Y:L:cjbcsGVh8FaKa8Mfh5cxhzaDcjefhHinaHaQaEa8Faz4gqce4ceGavfaqcd4ceGaPfar2fgXcdtfydbcotfa5aqceGfaXar2fRbbcotfcnfBdbaHclfhHazc98fgzc989hmbkaDydjegzIdyaDyd:megHIdyMaDyd:eegqIdyaDyd1egXIdyMMg8XaqIdwaXIdwMJbbbZNgANazIdUaHIdUMaqIdUaXIdUMMg8WMg8Sa8SMazIdaaHIdaMaqIdaaXIdaMMg8YaqIdzaXIdzMJbbbZNg8SNMa8SNazId8SaHId8SMaqId8SaXId8SMMgRa8SNazId80aHId80MaqId80aXId80MMg8UMg8Sa8SMazId3aHId3MaqId3aXId3MMg8VaqIdxaXIdxMJbbbZNg8SNMa8SNazId8KaHId8KMaqId8KaXId8KMMg8Za8SNazId8WaHId8WMaqId8WaXId8WMMg80Mg8Sa8SMazIdKaHIdKMaqIdKaXIdKMMgyaANMaANazId88aHId88MaqId88aXId88MMg8PMMM:lgIa8RazIdCaHIdCMaqIdCaXIdCMMN9Ea8XazIdwaHIdwMJbbbZNgANa8WMg8Sa8SMa8YazIdzaHIdzMJbbbZNg8SNMa8SNaRa8SNa8UMg8Sa8SMa8VazIdxaHIdxMJbbbZNg8SNMa8SNa8Za8SNa80Mg8Sa8SMayaANMaANa8PMMM:laIJ;d;1UZN9DGhqxekaKa8Mfh8FcbhzcrhHindnaCaz4ceGTmba8FazceGfazce4ceGavfazcd4aPfar2fgqar2fRbbgXcFeSmbaQaEaqcdtfydbcotfaXcotfc9efRbbaH4ceGTmbcbhqxdkaHcufhHcehqazcefgzcw9hmbkkaCcC2aqcq2fgH8Ve;W:L:cjbgzTmbaHc;Y:L:cjbfhqaKa8MfhCabasc8K2fhHindnasae9pmbaHaQaEazcD4ceGavfazcq4ceGaPfar2fgXcdtfydbcotfaCazcw4ceGfaXar2fRbbcotfgXc9ifIdbamMUdbaHclfaXc9mfIdbaxMUdbaHcwfaXc9qfIdbakMUdbaHcxfamaQaEazcv4ceGavfazco4ceGaPfar2fgXcdtfydbcotfaCazcl4ceGfaXar2fRbbcotfgXc9ifIdbMUdbaHczfaxaXc9mfIdbMUdbaHcCfakaXc9qfIdbMUdbaHcKfamaQaEazce4ceGavfazcd4ceGaPfar2fgXcdtfydbcotfaCazceGfaXar2fRbbcotfgzc9ifIdbMUdbaHc3faxazc9mfIdbMUdbaHcafakazc9qfIdbMUdbkaHc8KfhHascefhsaq8Vebhzaqcdfhqazmbkka8Aa39hmbkkavcefgva39hmbkaPcefgPa39hmbkaDyd2gYTmekaYcdtaDcxffc98fhzinazydbcbyd;C:L:cjbH:bjjjbbazc98fhzaYcufgYmbkkaDcjif8Kjjjjbask;Kxmiue99due99euz99eui99eud99dud99oudnalTmbaocd4hkaqcdGhxarc99fhqarcethmawawMhPcbhsindndnawavaiascdtfgoclfydbak2cdtfgzIdwgHavaoydbak2cdtfgOIdwgA:tgCaCNazIdbgXaOIdbgQ:tgLaLNazIdlgKaOIdlgY:tg8Aa8ANMMgEavaocwfydbak2cdtfgoIdwg3aA:tg5a5NaoIdbg8EaQ:tg8Fa8FNaoIdlgaaY:tghahNMMggaEag9EEgEa3aH:tgHaHNa8EaX:tgHaHNaaaK:tgHaHNMMgHaEaH9EE:rNgHaHMgH:lJbbb9p9DTmbaH:Ohoxekcjjjj94hokdnaLahNa8Aa8FN:tgHaHNa8Aa5NaCahN:tgXaXNaCa8FNaLa5N:tgKaKNMMg3Jbbbb9BmbJbbjZhEdnaoceaoce9kEgoamaoam9iEg8Jcd9imbJbbjZa8J:Z:vhEkarcb9imbaAaDIdw:th8KaYaDIdl:th8LaQaDIdb:th8Ma8Jcba8Jcb9kEh8NdnadTmbaHJbbjZa3:rgA:vgQNg3aAa8Jcefa8Jcdf2:Y:vgANh8EaKaQNgKaANhyaXaQNgXaXaANNh8PcbhIina8Jcba8Jcb9kEcefh8RaEaI:ZNgQaCNa8KMhgaQa8ANa8LMh8SaQaLNa8MMhRcbhzindndnaPaEaz:ZNgQahNa8SMgYNgH:lJbbb9p9DTmbaH:OhOxekcjjjj94hOkaOce91goaqaoaq6Eh8UdndnaPaQa5NagMgHNga:lJbbb9p9DTmbaa:Oh8Vxekcjjjj94h8Vka8Ua8Vce91goaqaoaq6Eg8Wcefar2fcefgoar2h8XdndnaPaQa8FNaRMgQNga:lJbbb9p9DTmbaa:Oh8Yxekcjjjj94h8Ykadaeaocdtfydbcotfaba8Yce91goaqaoaq6Eg8Zfa8XfcefRbbcotfgocnfa8Ucqta8ZcCtVa8WVBdbaoc9efg8Ua8URbbcea8YceGaOcetcdGVa8VcdtclGVtV86bbaoc9ifgOaQaANaOIdbMUdbaoc9mfgOaYaANaOIdbMUdbaoc9qfgOaHaANaOIdbMUdbaoc9ufgOaAaOIdbMUdbdnaxTmbaoc9yfgOa8PaOIdbMUdbaoc9CfgOaKayNaOIdbMUdbaoc9GfgOa3a8ENaOIdbMUdbaoc9KfgOaXayNaOIdbMUdbaoc9OfgOaXa8ENaOIdbMUdbaoc2fgOaKa8ENaOIdbMUdbaoc9WfgOaXaAa3aHNaXaQNaKaYNMMgY:mNgQNaOIdbMUdbaoctfgOaKaQNaOIdbMUdbaoc94fgOa3aQNaOIdbMUdbaoc98fgoaoIdbaYaQN:tUdbka8Razcefgz9hmbka8Jcufh8JaIa8NShoaIcefhIaoTmbxdkkcbh8Vina8Jcba8Jcb9kEcefh8UaEa8V:ZNgAaCNa8KMhYaAa8ANa8LMhHaAaLNa8MMhXcbhoindndnaPaEao:ZNgAahNaHMNgQ:lJbbb9p9DTmbaQ:Ohzxekcjjjj94hzkazce91gzaqazaq6EhzdndnaPaAa5NaYMNgQ:lJbbb9p9DTmbaQ:OhOxekcjjjj94hOkazaOce91gOaqaOaq6Ecefar2fcefar2hzdndnaPaAa8FNaXMNgA:lJbbb9p9DTmbaA:OhOxekcjjjj94hOkabaOce91gOaqaOaq6Efazfcefce86bba8Uaocefgo9hmbka8Jcufh8Ja8Va8NShoa8Vcefh8VaoTmbkkascifgsal6mbkkk:Nvezu8Jjjjjbcjd9Rgb8Kjjjjbcbheabcbcjdz:xjjjbhdc:W:H:cjbhbinabRbbgicC2glabcqf8Veb87e;4:L:cjbalabcdfgv8Peb83e;W:L:cjbaiabcefRbb86b;W;n:cjbadaifce86bbalavabcxfceaetc:F:d;avGEgi8Peb83e;6:L:cjbalai8Vew87e:c:M:cjbabcQfhbaecefgecK9hmbkcbhoinc;Y:L:cjbhrcbhvindnadavfgwRbbce9hmbavcC2c;W:L:cjbfhDcbhbcehqavc;W;n:cjbfhkinabcitc:G:H:cjbfhlcbhbcbheinaeavab4ceGalabfRbbtVheabcefgbcw9hmbkdnadaecFeGgxfgmRbbmbaxcC2c;W:L:cjbfhPcbhbcehsindnaDabcq2gif8VebgbTmbaraifheaPaifhiinaialabcl4csGfRbbcltalabcw4csGfRbbcwtValabcsGfRbbV87ebaicdfhiae8VebhbaecdfheabmbkkcehbasceGhecbhsaembkamce86bbaxakRbb86b;W;n:cjbkcehbaqceGhlcbhqalmbkawcd86bbkarcCfhravcefgvcjd9hmbkaocefgoci9hmbkcbhic;W:L:cjbhvincuhlavhbinalcefhlab8Vebheabcdfhbaembkaial86b;W;p:cjbavcCfhvaicefgicjd9hmbkadcjdf8Kjjjjbk9DeeuabcFeaicdtz:xjjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk;Bidqui998Jjjjjbc;Wb9Rgl8Kjjjjbalcxfcbc;Kbz:xjjjb8Aadcd4adfhvcehoinaogrcethoarav6mbkalcuarcdtgoarcFFFFi0Ecbyd;y:L:cjbHjjjjbbgvBdxavcFeaoz:xjjjbhwdnadTmbaicd4hDarcufhqcbhkindndnawcbaeakaD2cdtfgrydlgiaicjjjj94SEgocH4ao7c:F:b:DD2cbarydbgxaxcjjjj94SEgocH4ao7c;D;O:B8J27cbarydwgmamcjjjj94SEgrcH4ar7c:3F;N8N27aqGgvcdtfgrydbgocuSmbam::hPai::hsax::hzcehiinaihrdnaeaoaD2cdtfgiIdbaz9CmbaiIdlas9CmbaiIdwaP9BmikarcefhiawavarfaqGgvcdtfgrydbgocu9hmbkkarakBdbakhokabakcdtfaoBdbakcefgkad9hmbkkalydxcbyd;C:L:cjbH:bjjjbbalc;Wbf8Kjjjjbk9teiucbcbyd;G:L:cjbgeabcifc98GfgbBd;G:L:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd;G:L:cjbgeabcrfc94GfgbBd;G:L:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikTeeucbabcbyd;G:L:cjbge9Rcifc98GaefgbBd;G:L:cjbdnabZbcztge9nmbabae9RcFFifcz4nb8Akk6eiucbhidnadTmbdninabRbbglaeRbbgv9hmeaecefheabcefhbadcufgdmbxdkkalav9Rhikaikk;0vdbcj:Gdk;yvFFuuFFuuFFuuFFuFFFuFFFuFbbbbbbbbebbbdbbbbbbbebbbebbbdbbbbbbbbbbbeeeeeebebbeebbebbebbbeeebbbbebbbbbbbbbbbbbbbbbbbeeeeeeebebbbeeebbeebbbbbebbbbbebebbbbbbbbbbbbbbbdiorbelvlbodveribbbbbbbbbbbbbbbbbbbbbbebbbbbbbbbbbbbbbbbbbbbibbbbbbbbbbbbbbbbbbbbbobbbbbbbbbbbbbbbbbbbbbrbaebbbbbbbbbbbbbbbbbbsd8We8YbbbbbbbhiaebbbbbbQe8Ke9cebbbbbbbbbbbbbbbbLb8KebbbbbbbbbbbbbbbbbbKbbbbbbbbbbbbbbbbbbbbbYeJbilbbbbbbbbbbbbbbbbEe80e8WlbbbbbbzlAbbbbbbb5eJdnibbbbbbai8Kbbbbbbb8Ee9ce8Ylcibbbb8Yebbbbbbbb8FdOlAdbbbbbb80e8Ylbbbbbb88eTi8KiJv8Jlbbbbbbbbbbbb89e9td8Kv9qibbbbndlvaibbbbZd8Li8KvbbbbbbJdTibbbbbb9Pe81b9GvoiBvbbbbbbbbbbbb9Re9JbvoWibbbbvibbbbbbbb9VeWi9Gvbbbbbb8WvBbbbbbbb9:b9ceBvbbbbbbbbbbbbbbbbubWibbbbbbbbbbbbbbbbbb;Wd9hvSrbbbbbbWl9NvbbbbbbFbbbbbbbbbbbbbbbbbbbbbFFuuFFuuFFuuFFuFFFuFFFuFbc;y:Ldkxebbbdbbb;W:Obb";
    var wasmpack = new Uint8Array([
      32,
      0,
      65,
      2,
      1,
      106,
      34,
      33,
      3,
      128,
      11,
      4,
      13,
      64,
      6,
      253,
      10,
      7,
      15,
      116,
      127,
      5,
      8,
      12,
      40,
      16,
      19,
      54,
      20,
      9,
      27,
      255,
      113,
      17,
      42,
      67,
      24,
      23,
      146,
      148,
      18,
      14,
      22,
      45,
      70,
      69,
      56,
      114,
      101,
      21,
      25,
      63,
      75,
      136,
      108,
      28,
      118,
      29,
      73,
      115
    ]);
    if (typeof WebAssembly !== "object") {
      return {
        supported: false
      };
    }
    var instance;
    var ready2 = WebAssembly.instantiate(unpack(wasm), {}).then(function(result) {
      instance = result.instance;
      instance.exports.__wasm_call_ctors();
    });
    function unpack(data) {
      var result = new Uint8Array(data.length);
      for (var i = 0; i < data.length; ++i) {
        var ch = data.charCodeAt(i);
        result[i] = ch > 96 ? ch - 97 : ch > 64 ? ch - 39 : ch + 4;
      }
      var write = 0;
      for (var i = 0; i < data.length; ++i) {
        result[write++] = result[i] < 60 ? wasmpack[result[i]] : (result[i] - 60) * 64 + result[++i];
      }
      return result.buffer.slice(0, write);
    }
    function assert(cond) {
      if (!cond) {
        throw new Error("Assertion failed");
      }
    }
    function bytes(view) {
      return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    }
    function genremap(fun, positions, vertices, stride) {
      var sbrk = instance.exports.sbrk;
      var rp = sbrk(vertices * 4);
      var sp = sbrk(vertices * stride * 4);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(positions), sp);
      fun(rp, sp, vertices, stride * 4);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var remap = new Uint32Array(vertices);
      new Uint8Array(remap.buffer).set(heap.subarray(rp, rp + vertices * 4));
      sbrk(rp - sbrk(0));
      return remap;
    }
    function reorder(fun, indices, vertices) {
      var sbrk = instance.exports.sbrk;
      var ip = sbrk(indices.length * 4);
      var rp = sbrk(vertices * 4);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      var indices8 = bytes(indices);
      heap.set(indices8, ip);
      var unique = fun(rp, ip, indices.length, vertices);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var remap = new Uint32Array(vertices);
      new Uint8Array(remap.buffer).set(heap.subarray(rp, rp + vertices * 4));
      sbrk(ip - sbrk(0));
      for (var i = 0; i < indices.length; ++i) indices[i] = remap[indices[i]];
      return [remap, unique];
    }
    function maxindex(source) {
      var result = 0;
      for (var i = 0; i < source.length; ++i) {
        var index = source[i];
        result = result < index ? index : result;
      }
      return result;
    }
    function simplify(fun, indices, index_count, vertex_positions, vertex_count, vertex_positions_stride, target_index_count, target_error, options) {
      var sbrk = instance.exports.sbrk;
      var te = sbrk(4);
      var ti = sbrk(index_count * 4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var si = sbrk(index_count * 4);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(indices), si);
      var result = fun(ti, si, index_count, sp, vertex_count, vertex_positions_stride, target_index_count, target_error, options, te);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Uint32Array(result);
      bytes(target).set(heap.subarray(ti, ti + result * 4));
      var error = new Float32Array(1);
      bytes(error).set(heap.subarray(te, te + 4));
      sbrk(te - sbrk(0));
      return [target, error[0]];
    }
    function simplifyAttr(fun, indices, index_count, vertex_positions, vertex_count, vertex_positions_stride, vertex_attributes, vertex_attributes_stride, attribute_weights, vertex_lock, target_index_count, target_error, options) {
      var sbrk = instance.exports.sbrk;
      var te = sbrk(4);
      var ti = sbrk(index_count * 4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var sa = sbrk(vertex_count * vertex_attributes_stride);
      var sw = sbrk(attribute_weights.length * 4);
      var si = sbrk(index_count * 4);
      var vl = vertex_lock ? sbrk(vertex_count) : 0;
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(vertex_attributes), sa);
      heap.set(bytes(attribute_weights), sw);
      heap.set(bytes(indices), si);
      if (vertex_lock) {
        heap.set(bytes(vertex_lock), vl);
      }
      var result = fun(
        ti,
        si,
        index_count,
        sp,
        vertex_count,
        vertex_positions_stride,
        sa,
        vertex_attributes_stride,
        sw,
        attribute_weights.length,
        vl,
        target_index_count,
        target_error,
        options,
        te
      );
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Uint32Array(result);
      bytes(target).set(heap.subarray(ti, ti + result * 4));
      var error = new Float32Array(1);
      bytes(error).set(heap.subarray(te, te + 4));
      sbrk(te - sbrk(0));
      return [target, error[0]];
    }
    function simplifyUpdate(fun, indices, index_count, vertex_positions, vertex_count, vertex_positions_stride, vertex_attributes, vertex_attributes_stride, attribute_weights, vertex_lock, target_index_count, target_error, options) {
      var sbrk = instance.exports.sbrk;
      var te = sbrk(4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var sa = sbrk(vertex_count * vertex_attributes_stride);
      var sw = sbrk(attribute_weights.length * 4);
      var si = sbrk(index_count * 4);
      var vl = vertex_lock ? sbrk(vertex_count) : 0;
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(vertex_attributes), sa);
      heap.set(bytes(attribute_weights), sw);
      heap.set(bytes(indices), si);
      if (vertex_lock) {
        heap.set(bytes(vertex_lock), vl);
      }
      var result = fun(
        si,
        index_count,
        sp,
        vertex_count,
        vertex_positions_stride,
        sa,
        vertex_attributes_stride,
        sw,
        attribute_weights.length,
        vl,
        target_index_count,
        target_error,
        options,
        te
      );
      heap = new Uint8Array(instance.exports.memory.buffer);
      bytes(indices).set(heap.subarray(si, si + result * 4));
      bytes(vertex_positions).set(heap.subarray(sp, sp + vertex_count * vertex_positions_stride));
      bytes(vertex_attributes).set(heap.subarray(sa, sa + vertex_count * vertex_attributes_stride));
      var error = new Float32Array(1);
      bytes(error).set(heap.subarray(te, te + 4));
      sbrk(te - sbrk(0));
      return [result, error[0]];
    }
    function simplifyScale(fun, vertex_positions, vertex_count, vertex_positions_stride) {
      var sbrk = instance.exports.sbrk;
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      var result = fun(sp, vertex_count, vertex_positions_stride);
      sbrk(sp - sbrk(0));
      return result;
    }
    function simplifyPoints(fun, vertex_positions, vertex_count, vertex_positions_stride, vertex_colors, vertex_colors_stride, color_weight, target_vertex_count) {
      var sbrk = instance.exports.sbrk;
      var ti = sbrk(target_vertex_count * 4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var sc = vertex_colors ? sbrk(vertex_count * vertex_colors_stride) : 0;
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      if (vertex_colors) {
        heap.set(bytes(vertex_colors), sc);
      }
      var result = fun(ti, sp, vertex_count, vertex_positions_stride, sc, vertex_colors_stride, color_weight, target_vertex_count);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Uint32Array(result);
      bytes(target).set(heap.subarray(ti, ti + result * 4));
      sbrk(ti - sbrk(0));
      return target;
    }
    function simplifySloppy(fun, indices, index_count, vertex_positions, vertex_count, vertex_positions_stride, vertex_lock, target_index_count, target_error) {
      var sbrk = instance.exports.sbrk;
      var te = sbrk(4);
      var ti = sbrk(index_count * 4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var si = sbrk(index_count * 4);
      var vl = vertex_lock ? sbrk(vertex_count) : 0;
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(indices), si);
      if (vertex_lock) {
        heap.set(bytes(vertex_lock), vl);
      }
      var result = fun(ti, si, index_count, sp, vertex_count, vertex_positions_stride, vl, target_index_count, target_error, te);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Uint32Array(result);
      bytes(target).set(heap.subarray(ti, ti + result * 4));
      var error = new Float32Array(1);
      bytes(error).set(heap.subarray(te, te + 4));
      sbrk(te - sbrk(0));
      return [target, error[0]];
    }
    function simplifyPrune(fun, indices, index_count, vertex_positions, vertex_count, vertex_positions_stride, target_error) {
      var sbrk = instance.exports.sbrk;
      var ti = sbrk(index_count * 4);
      var sp = sbrk(vertex_count * vertex_positions_stride);
      var si = sbrk(index_count * 4);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(indices), si);
      var result = fun(ti, si, index_count, sp, vertex_count, vertex_positions_stride, target_error);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Uint32Array(result);
      bytes(target).set(heap.subarray(ti, ti + result * 4));
      sbrk(ti - sbrk(0));
      return target;
    }
    function remesh(fun, indices, vertex_positions, vertex_positions_stride, resolution, options) {
      var sbrk = instance.exports.sbrk;
      var sp = sbrk(vertex_positions.byteLength);
      var si = sbrk(indices.byteLength);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(vertex_positions), sp);
      heap.set(bytes(indices), si);
      var vertex_count = vertex_positions.byteLength / vertex_positions_stride;
      var capacity = fun(0, 0, si, indices.length, sp, vertex_count, vertex_positions_stride, resolution, options);
      var tp = sbrk(capacity * 9 * 4);
      var count = fun(tp, capacity, si, indices.length, sp, vertex_count, vertex_positions_stride, resolution, options);
      assert(count <= capacity);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var target = new Float32Array(count * 9);
      bytes(target).set(heap.subarray(tp, tp + target.byteLength));
      sbrk(sp - sbrk(0));
      return target;
    }
    var simplifyOptions = {
      LockBorder: 1,
      Sparse: 2,
      ErrorAbsolute: 4,
      Prune: 8,
      Regularize: 16,
      Permissive: 32,
      RegularizeLight: 64,
      PreserveFolds: 128,
      ErrorClamped: 256,
      _InternalDebug: 1 << 30
      // internal, don't use!
    };
    var remeshOptions = {
      Shell: 1,
      Solve: 2,
      Thicken: 0,
      // currently a no-op but may be re-added in the future
      _InternalDebug: 1 << 30
      // internal, don't use!
    };
    return {
      ready: ready2,
      supported: true,
      compactMesh: function(indices) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = reorder(instance.exports.meshopt_optimizeVertexFetchRemap, indices32, maxindex(indices) + 1);
        if (indices !== indices32) {
          for (var i = 0; i < indices32.length; ++i) {
            indices[i] = indices32[i];
          }
        }
        return result;
      },
      generatePositionRemap: function(vertex_positions, vertex_positions_stride) {
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        return genremap(
          instance.exports.meshopt_generatePositionRemap,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride
        );
      },
      simplify: function(indices, vertex_positions, vertex_positions_stride, target_index_count, target_error, flags) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(target_index_count >= 0 && target_index_count <= indices.length);
        assert(target_index_count % 3 == 0);
        assert(target_error >= 0);
        var options = 0;
        for (var i = 0; i < (flags ? flags.length : 0); ++i) {
          assert(flags[i] in simplifyOptions);
          options |= simplifyOptions[flags[i]];
        }
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = simplify(
          instance.exports.meshopt_simplify,
          indices32,
          indices.length,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4,
          target_index_count,
          target_error,
          options
        );
        result[0] = indices instanceof Uint32Array ? result[0] : new indices.constructor(result[0]);
        return result;
      },
      simplifyWithAttributes: function(indices, vertex_positions, vertex_positions_stride, vertex_attributes, vertex_attributes_stride, attribute_weights, vertex_lock, target_index_count, target_error, flags) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(vertex_attributes instanceof Float32Array);
        assert(vertex_attributes.length == vertex_attributes_stride * (vertex_positions.length / vertex_positions_stride));
        assert(vertex_attributes_stride >= 0);
        assert(vertex_lock == null || vertex_lock instanceof Uint8Array);
        assert(vertex_lock == null || vertex_lock.length == vertex_positions.length / vertex_positions_stride);
        assert(target_index_count >= 0 && target_index_count <= indices.length);
        assert(target_index_count % 3 == 0);
        assert(target_error >= 0);
        assert(Array.isArray(attribute_weights));
        assert(vertex_attributes_stride >= attribute_weights.length);
        assert(attribute_weights.length <= 32);
        for (var i = 0; i < attribute_weights.length; ++i) {
          assert(attribute_weights[i] >= 0);
        }
        var options = 0;
        for (var i = 0; i < (flags ? flags.length : 0); ++i) {
          assert(flags[i] in simplifyOptions);
          options |= simplifyOptions[flags[i]];
        }
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = simplifyAttr(
          instance.exports.meshopt_simplifyWithAttributes,
          indices32,
          indices.length,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4,
          vertex_attributes,
          vertex_attributes_stride * 4,
          new Float32Array(attribute_weights),
          vertex_lock,
          target_index_count,
          target_error,
          options
        );
        result[0] = indices instanceof Uint32Array ? result[0] : new indices.constructor(result[0]);
        return result;
      },
      simplifyWithUpdate: function(indices, vertex_positions, vertex_positions_stride, vertex_attributes, vertex_attributes_stride, attribute_weights, vertex_lock, target_index_count, target_error, flags) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(vertex_attributes instanceof Float32Array);
        assert(vertex_attributes.length == vertex_attributes_stride * (vertex_positions.length / vertex_positions_stride));
        assert(vertex_attributes_stride >= 0);
        assert(vertex_lock == null || vertex_lock instanceof Uint8Array);
        assert(vertex_lock == null || vertex_lock.length == vertex_positions.length / vertex_positions_stride);
        assert(target_index_count >= 0 && target_index_count <= indices.length);
        assert(target_index_count % 3 == 0);
        assert(target_error >= 0);
        assert(Array.isArray(attribute_weights));
        assert(vertex_attributes_stride >= attribute_weights.length);
        assert(attribute_weights.length <= 32);
        for (var i = 0; i < attribute_weights.length; ++i) {
          assert(attribute_weights[i] >= 0);
        }
        var options = 0;
        for (var i = 0; i < (flags ? flags.length : 0); ++i) {
          assert(flags[i] in simplifyOptions);
          options |= simplifyOptions[flags[i]];
        }
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = simplifyUpdate(
          instance.exports.meshopt_simplifyWithUpdate,
          indices32,
          indices.length,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4,
          vertex_attributes,
          vertex_attributes_stride * 4,
          new Float32Array(attribute_weights),
          vertex_lock,
          target_index_count,
          target_error,
          options
        );
        if (indices !== indices32) {
          for (var i = 0; i < result[0]; ++i) {
            indices[i] = indices32[i];
          }
        }
        return result;
      },
      getScale: function(vertex_positions, vertex_positions_stride) {
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        return simplifyScale(
          instance.exports.meshopt_simplifyScale,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4
        );
      },
      simplifyPoints: function(vertex_positions, vertex_positions_stride, target_vertex_count, vertex_colors, vertex_colors_stride, color_weight) {
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(target_vertex_count >= 0 && target_vertex_count <= vertex_positions.length / vertex_positions_stride);
        if (vertex_colors) {
          assert(vertex_colors instanceof Float32Array);
          assert(vertex_colors.length % vertex_colors_stride == 0);
          assert(vertex_colors_stride >= 3);
          assert(vertex_positions.length / vertex_positions_stride == vertex_colors.length / vertex_colors_stride);
          return simplifyPoints(
            instance.exports.meshopt_simplifyPoints,
            vertex_positions,
            vertex_positions.length / vertex_positions_stride,
            vertex_positions_stride * 4,
            vertex_colors,
            vertex_colors_stride * 4,
            color_weight || 0,
            target_vertex_count
          );
        } else {
          return simplifyPoints(
            instance.exports.meshopt_simplifyPoints,
            vertex_positions,
            vertex_positions.length / vertex_positions_stride,
            vertex_positions_stride * 4,
            void 0,
            0,
            0,
            target_vertex_count
          );
        }
      },
      simplifySloppy: function(indices, vertex_positions, vertex_positions_stride, vertex_lock, target_index_count, target_error) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(vertex_lock == null || vertex_lock instanceof Uint8Array);
        assert(vertex_lock == null || vertex_lock.length == vertex_positions.length / vertex_positions_stride);
        assert(target_index_count >= 0 && target_index_count <= indices.length);
        assert(target_index_count % 3 == 0);
        assert(target_error >= 0);
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = simplifySloppy(
          instance.exports.meshopt_simplifySloppy,
          indices32,
          indices.length,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4,
          vertex_lock,
          target_index_count,
          target_error
        );
        result[0] = indices instanceof Uint32Array ? result[0] : new indices.constructor(result[0]);
        return result;
      },
      simplifyPrune: function(indices, vertex_positions, vertex_positions_stride, target_error) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(target_error >= 0);
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        var result = simplifyPrune(
          instance.exports.meshopt_simplifyPrune,
          indices32,
          indices.length,
          vertex_positions,
          vertex_positions.length / vertex_positions_stride,
          vertex_positions_stride * 4,
          target_error
        );
        result = indices instanceof Uint32Array ? result : new indices.constructor(result);
        return result;
      },
      remesh: function(indices, vertex_positions, vertex_positions_stride, resolution, flags) {
        assert(
          indices instanceof Uint32Array || indices instanceof Int32Array || indices instanceof Uint16Array || indices instanceof Int16Array
        );
        assert(indices.length % 3 == 0);
        assert(vertex_positions instanceof Float32Array);
        assert(vertex_positions.length % vertex_positions_stride == 0);
        assert(vertex_positions_stride >= 3);
        assert(resolution >= 4 && resolution <= 256);
        var options = 0;
        for (var i = 0; i < (flags ? flags.length : 0); ++i) {
          assert(flags[i] in remeshOptions);
          options |= remeshOptions[flags[i]];
        }
        var indices32 = indices.BYTES_PER_ELEMENT == 4 ? indices : new Uint32Array(indices);
        return remesh(instance.exports.meshopt_remesh, indices32, vertex_positions, vertex_positions_stride * 4, resolution, options);
      }
    };
  })();

  // src/reduce/engine.mjs
  var RAYSTACK = new Int32Array(4096);
  var ready = MeshoptSimplifier.ready;
  var rng = (seed) => () => {
    seed = seed + 1831565813 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
  var Tree = class {
    /** made is a tree that was built elsewhere (its plain arrays), so workers don't build it again */
    constructor(V, I, made2) {
      if (made2) {
        Object.assign(this, made2, { V, I });
        return;
      }
      this.V = V;
      this.I = I;
      const n = I.length / 3, C = this.C = new Float32Array(n * 3), o = this.o = new Uint32Array(n), N = this.N = new Float32Array(n * 3);
      for (let t = 0; t < n; t++) {
        o[t] = t;
        const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
        for (let k = 0; k < 3; k++) C[t * 3 + k] = (V[a + k] + V[b + k] + V[c + k]) / 3;
        const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
        N[t * 3] = uy * vz - uz * vy;
        N[t * 3 + 1] = uz * vx - ux * vz;
        N[t * 3 + 2] = ux * vy - uy * vx;
      }
      this.box = new Float32Array(n * 6 + 12);
      this.kid = new Int32Array(n * 2 + 4);
      this.n = 0;
      if (n) this.build(0, n);
    }
    build(s, e, deep = 0) {
      const id = this.n++, B = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30], cb = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30];
      for (let i2 = s; i2 < e; i2++) {
        const t = this.o[i2];
        for (let k = 0; k < 3; k++) {
          for (let j2 = 0; j2 < 3; j2++) {
            const x = this.V[this.I[t * 3 + j2] * 3 + k];
            if (x < B[k]) B[k] = x;
            if (x > B[k + 3]) B[k + 3] = x;
          }
          const c = this.C[t * 3 + k];
          if (c < cb[k]) cb[k] = c;
          if (c > cb[k + 3]) cb[k + 3] = c;
        }
      }
      for (let k = 0; k < 6; k++) this.box[id * 6 + k] = B[k] + (k < 3 ? -1 : 1) * 1e-7 * Math.abs(B[k]);
      if (e - s <= 6) {
        this.kid[id * 2] = -1 - s;
        this.kid[id * 2 + 1] = e;
        return id;
      }
      let ax = 0;
      for (let k = 1; k < 3; k++) if (cb[k + 3] - cb[k] > cb[ax + 3] - cb[ax]) ax = k;
      const m = (cb[ax] + cb[ax + 3]) / 2;
      let i = s, j = e - 1;
      const o = this.o;
      while (i <= j) {
        if (this.C[o[i] * 3 + ax] < m) i++;
        else {
          const t = o[i];
          o[i] = o[j];
          o[j--] = t;
        }
      }
      if (i === s || i === e || deep > 40) i = s + e >> 1;
      const a = this.build(s, i, deep + 1), b = this.build(i, e, deep + 1);
      this.kid[id * 2] = a;
      this.kid[id * 2 + 1] = b;
      return id;
    }
    boxd(i, x, y, z) {
      const b = this.box, k = i * 6;
      let d = Math.max(b[k] - x, 0, x - b[k + 3]), r = d * d;
      d = Math.max(b[k + 1] - y, 0, y - b[k + 4]);
      r += d * d;
      d = Math.max(b[k + 2] - z, 0, z - b[k + 5]);
      return r + d * d;
    }
    arrays() {
      return { C: this.C, o: this.o, N: this.N, box: this.box, kid: this.kid, n: this.n };
    }
    // does a ray from a point hit anything? (skip: a triangle to ignore; pass[t]: see-through triangles). Returns the hit distance or Infinity; any=true stops at the first hit
    ray(x, y, z, dx, dy, dz, any = true, pass = null, max = 1e30) {
      if (!this.n) return Infinity;
      const st = RAYSTACK, V = this.V, I = this.I, B = this.box, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
      let sp = 1, best = max;
      st[0] = 0;
      this.hit = -1;
      while (sp) {
        const i = st[--sp], k = i * 6;
        let a = (B[k] - x) * ix, b = (B[k + 3] - x) * ix, lo = Math.min(a, b), hi = Math.max(a, b);
        a = (B[k + 1] - y) * iy;
        b = (B[k + 4] - y) * iy;
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
        a = (B[k + 2] - z) * iz;
        b = (B[k + 5] - z) * iz;
        lo = Math.max(lo, Math.min(a, b));
        hi = Math.min(hi, Math.max(a, b));
        if (!(hi >= Math.max(lo, 0)) || lo > best) continue;
        const l = this.kid[i * 2], r = this.kid[i * 2 + 1];
        if (l >= 0) {
          st[sp++] = l;
          st[sp++] = r;
          continue;
        }
        for (let q = -1 - l; q < r; q++) {
          const t = this.o[q];
          if (pass && pass[t]) continue;
          const a2 = I[t * 3] * 3, b2 = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ax = V[a2], ay = V[a2 + 1], az = V[a2 + 2], ux = V[b2] - ax, uy = V[b2 + 1] - ay, uz = V[b2 + 2] - az, vx = V[c] - ax, vy = V[c + 1] - ay, vz = V[c + 2] - az, px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
          if (Math.abs(det) < 1e-30 || this.front && det < 0 || this.way && !this.ds[t] && det * this.way > 0) continue;
          const f = 1 / det, sx = x - ax, sy = y - ay, sz = z - az, u = (sx * px + sy * py + sz * pz) * f;
          if (u < -1e-6 || u > 1.000001) continue;
          const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, v = (dx * qx + dy * qy + dz * qz) * f;
          if (v < -1e-6 || u + v > 1.000001) continue;
          const w = (vx * qx + vy * qy + vz * qz) * f;
          if (w <= 0 || w >= best) continue;
          best = w;
          this.hit = t;
          if (any) return w;
        }
      }
      return best >= max ? Infinity : best;
    }
    // nearest point; nx.. (optional): only triangles that face the same way, so a thin plate's back is never taken for its front
    near(x, y, z, nx, ny, nz, max2 = 1e30) {
      const st = [0], V = this.V, I = this.I, r = this.r || (this.r = { d: 0, t: 0, u: 0, v: 0, w: 0 });
      r.d = max2;
      r.t = -1;
      if (!this.n) return r;
      while (st.length) {
        const i = st.pop();
        if (this.boxd(i, x, y, z) >= r.d) continue;
        const a = this.kid[i * 2], b = this.kid[i * 2 + 1];
        if (a >= 0) {
          const da = this.boxd(a, x, y, z), db = this.boxd(b, x, y, z);
          if (da < db) st.push(b, a);
          else st.push(a, b);
          continue;
        }
        for (let q = -1 - a; q < b; q++) {
          const t = this.o[q];
          if (nx !== void 0 && this.N[t * 3] * nx + this.N[t * 3 + 1] * ny + this.N[t * 3 + 2] * nz < 0) continue;
          this.tri(t, x, y, z, V, I, r);
        }
      }
      return r;
    }
    // every triangle within a distance (facing the same way when a normal is given): fn(triangle, u, v, w)
    within(x, y, z, nx, ny, nz, rad2, fn) {
      if (!this.n) return;
      const st = [0], V = this.V, I = this.I, r = { d: 0, t: 0, u: 0, v: 0, w: 0 };
      while (st.length) {
        const i = st.pop();
        if (this.boxd(i, x, y, z) >= rad2) continue;
        const a = this.kid[i * 2], b = this.kid[i * 2 + 1];
        if (a >= 0) {
          st.push(a, b);
          continue;
        }
        for (let q = -1 - a; q < b; q++) {
          const t = this.o[q];
          if (nx !== void 0 && this.N[t * 3] * nx + this.N[t * 3 + 1] * ny + this.N[t * 3 + 2] * nz < 0) continue;
          r.d = rad2;
          r.t = -1;
          this.tri(t, x, y, z, V, I, r);
          if (r.t >= 0) fn(r);
        }
      }
    }
    tri(t, x, y, z, V, I, r) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ax = V[a], ay = V[a + 1], az = V[a + 2], e1x = V[b] - ax, e1y = V[b + 1] - ay, e1z = V[b + 2] - az, e2x = V[c] - ax, e2y = V[c + 1] - ay, e2z = V[c + 2] - az, px = x - ax, py = y - ay, pz = z - az;
      const d1 = e1x * px + e1y * py + e1z * pz, d2 = e2x * px + e2y * py + e2z * pz, a11 = e1x * e1x + e1y * e1y + e1z * e1z, a12 = e1x * e2x + e1y * e2y + e1z * e2z, a22 = e2x * e2x + e2y * e2y + e2z * e2z, d3 = d1 - a11, d4 = d2 - a12, d5 = d1 - a12, d6 = d2 - a22;
      let v, w;
      const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
      if (d1 <= 0 && d2 <= 0) v = w = 0;
      else if (d3 >= 0 && d4 <= d3) {
        v = 1;
        w = 0;
      } else if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        v = d1 / (d1 - d3 || 1);
        w = 0;
      } else if (d6 >= 0 && d5 <= d6) {
        v = 0;
        w = 1;
      } else if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        w = d2 / (d2 - d6 || 1);
        v = 0;
      } else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        w = (d4 - d3) / (d4 - d3 + (d5 - d6) || 1);
        v = 1 - w;
      } else {
        const q = va + vb + vc;
        if (!(Math.abs(q) > 0)) return;
        v = vb / q;
        w = vc / q;
      }
      const qx = px - e1x * v - e2x * w, qy = py - e1y * v - e2y * w, qz = pz - e1z * v - e2z * w, d = qx * qx + qy * qy + qz * qz;
      if (d < r.d) {
        r.d = d;
        r.t = t;
        r.u = 1 - v - w;
        r.v = v;
        r.w = w;
      }
    }
  };
  function samples(V, I, n, rand) {
    const m = I.length / 3, A = new Float64Array(m);
    let s = 0;
    for (let t2 = 0; t2 < m; t2++) {
      const a = I[t2 * 3] * 3, b = I[t2 * 3 + 1] * 3, c = I[t2 * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
      s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      A[t2] = s;
    }
    const out = [];
    let t = 0;
    for (let i = 0; i < n; i++) {
      const x = (i + rand()) / n * s;
      while (t < m - 1 && A[t] < x) t++;
      let u = rand(), v = rand();
      if (u + v > 1) {
        u = 1 - u;
        v = 1 - v;
      }
      out.push([t, 1 - u - v, u, v]);
    }
    return out;
  }
  var pct = (a, p) => {
    if (!a.length) return 0;
    a.sort((x, y) => x - y);
    return a[Math.min(a.length - 1, Math.floor(a.length * p))];
  };
  function tears(P, T0, T1, count, rand) {
    const { V, I0, tol } = P, at = [], pin = [];
    let looks = 0;
    const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let i = 0; i < T0.box.length && i < 6; i++) (i < 3 ? lo : hi)[i % 3] = T0.box[i];
    const R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * 1.1, near = tol * 6;
    T0.front = T1.front = true;
    for (const [t, u, v, w] of samples(V, I0, count, rand)) {
      const a = I0[t * 3] * 3, b = I0[t * 3 + 1] * 3, c = I0[t * 3 + 2] * 3;
      let nx = T0.N[t * 3], ny = T0.N[t * 3 + 1], nz = T0.N[t * 3 + 2];
      const l = Math.hypot(nx, ny, nz);
      if (!l) continue;
      nx /= l;
      ny /= l;
      nz /= l;
      let dx = nx + (rand() - 0.5) * 2.2, dy = ny + (rand() - 0.5) * 2.2, dz = nz + (rand() - 0.5) * 2.2;
      const m = Math.hypot(dx, dy, dz) || 1;
      dx /= m;
      dy /= m;
      dz /= m;
      if (dx * nx + dy * ny + dz * nz < 0.2) continue;
      const x = V[a] * u + V[b] * v + V[c] * w + dx * R, y = V[a + 1] * u + V[b + 1] * v + V[c + 1] * w + dy * R, z = V[a + 2] * u + V[b + 2] * v + V[c + 2] * w + dz * R;
      const t0 = T0.ray(x, y, z, -dx, -dy, -dz, false);
      if (Math.abs(t0 - R) > tol) continue;
      looks++;
      const t1 = T1.ray(x, y, z, -dx, -dy, -dz, false);
      if (Math.abs(t1 - t0) < near) continue;
      let e = [dy, -dx, 0];
      if (Math.abs(dz) > 0.8) e = [0, dz, -dy];
      const q = Math.hypot(...e);
      e = e.map((k) => k / q * tol * 2);
      const f = [dy * e[2] - dz * e[1], dz * e[0] - dx * e[2], dx * e[1] - dy * e[0]];
      let same = false;
      for (const [g, h] of [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]]) {
        const s = T0.ray(x + e[0] * g + f[0] * h, y + e[1] * g + f[1] * h, z + e[2] * g + f[2] * h, -dx, -dy, -dz, false);
        if (s === t1 || Math.abs(s - t1) < near) {
          same = true;
          break;
        }
      }
      if (same) continue;
      at.push(x - dx * R, y - dy * R, z - dz * R);
      pin.push(I0[t * 3], I0[t * 3 + 1], I0[t * 3 + 2]);
    }
    T0.front = T1.front = false;
    return { looks, at, pin };
  }
  function inspect(P, I0, I1, tol, job = {}, V1 = P.V, X1 = P.X) {
    const V = P.V, X = P.X, S = P.S, rand = rng(7), T1 = new Tree(V1, I1), n = Math.round(Math.min(job.samples || 24e3, Math.max(3e3, I0.length))), D = [], R = P.groups.map(() => []), p = [0, 0, 0], nn = [0, 0, 0], far = (tol * 60) ** 2, ng = P.groups.findIndex((g) => g.name === "NORMAL"), no = ng >= 0 ? P.groups[ng].at : -1;
    let gone = 0;
    const rad2 = (tol * 1.2) ** 2;
    for (const [t, u, v, w] of samples(V, I0, n, rand)) {
      const a = I0[t * 3], b = I0[t * 3 + 1], c = I0[t * 3 + 2];
      for (let k = 0; k < 3; k++) {
        p[k] = V[a * 3 + k] * u + V[b * 3 + k] * v + V[c * 3 + k] * w;
      }
      {
        const ux = V[b * 3] - V[a * 3], uy = V[b * 3 + 1] - V[a * 3 + 1], uz = V[b * 3 + 2] - V[a * 3 + 2], vx = V[c * 3] - V[a * 3], vy = V[c * 3 + 1] - V[a * 3 + 1], vz = V[c * 3 + 2] - V[a * 3 + 2];
        nn[0] = uy * vz - uz * vy;
        nn[1] = uz * vx - ux * vz;
        nn[2] = ux * vy - uy * vx;
      }
      let r = T1.near(p[0], p[1], p[2], nn[0], nn[1], nn[2], far);
      if (r.t < 0) {
        gone++;
        D.push(1e3 * tol);
        continue;
      }
      const d = Math.sqrt(r.d);
      D.push(d);
      const A = I1[r.t * 3], B = I1[r.t * 3 + 1], C = I1[r.t * 3 + 2];
      const dev = (g, gi, A2, B2, C2, r2) => {
        let s = 0;
        if (gi === ng) {
          let q = 0, l0 = 0, l1 = 0;
          for (let k = 0; k < 3; k++) {
            const x = X[a * S + no + k] * u + X[b * S + no + k] * v + X[c * S + no + k] * w, y = X1[A2 * S + no + k] * r2.u + X1[B2 * S + no + k] * r2.v + X1[C2 * S + no + k] * r2.w;
            q += x * y;
            l0 += x * x;
            l1 += y * y;
          }
          s = l0 && l1 ? Math.acos(Math.min(1, q / Math.sqrt(l0 * l1))) * 57.3 : 0;
        } else {
          for (let k = g.at; k < g.at + g.dim; k++) {
            const e = X[a * S + k] * u + X[b * S + k] * v + X[c * S + k] * w - X1[A2 * S + k] * r2.u - X1[B2 * S + k] * r2.v - X1[C2 * S + k] * r2.w;
            s += e * e;
          }
          s = Math.sqrt(s);
        }
        return s;
      };
      const S1 = P.groups.map((g, gi) => dev(g, gi, A, B, C, r));
      if (P.groups.some((g, gi) => S1[gi] > g.p95)) T1.within(p[0], p[1], p[2], nn[0], nn[1], nn[2], rad2, (h) => {
        const A2 = I1[h.t * 3], B2 = I1[h.t * 3 + 1], C2 = I1[h.t * 3 + 2];
        P.groups.forEach((g, gi) => {
          if (S1[gi] > g.p95) S1[gi] = Math.min(S1[gi], dev(g, gi, A2, B2, C2, h));
        });
      });
      S1.forEach((s, gi) => R[gi].push(s));
    }
    const DV = [], RV = P.groups.map(() => []), pin = [], m = I0.length / 3, step = Math.max(1, Math.ceil(m * 3 / (job.corners || 15e4)));
    for (let q = 0; q < m * 3; q += step) {
      const t = Math.floor(q / 3) * 3, j = q % 3, a = I0[t + j], b = I0[t + (j + 1) % 3], c = I0[t + (j + 2) % 3];
      for (let k = 0; k < 3; k++) p[k] = V[a * 3 + k] * 0.8 + (V[b * 3 + k] + V[c * 3 + k]) * 0.1;
      const r = T1.near(p[0], p[1], p[2]), d = Math.sqrt(r.d);
      DV.push(d);
      let off = d > tol * 1.6;
      P.groups.forEach((g, gi) => {
        if (g.name !== "COLOR" && g.name !== "DETAIL" && g.name !== "REGION") return;
        const dv = (r2) => {
          const A = I1[r2.t * 3], B = I1[r2.t * 3 + 1], C = I1[r2.t * 3 + 2];
          let s2 = 0;
          for (let k = g.at; k < g.at + g.dim; k++) {
            const e = X[a * S + k] * 0.8 + (X[b * S + k] + X[c * S + k]) * 0.1 - X1[A * S + k] * r2.u - X1[B * S + k] * r2.v - X1[C * S + k] * r2.w;
            s2 += e * e;
          }
          return Math.sqrt(s2);
        };
        let s = dv(r);
        if (s > g.p99) T1.within(p[0], p[1], p[2], void 0, 0, 0, rad2, (h) => {
          s = Math.min(s, dv(h));
        });
        RV[gi].push(s);
        if (s > g.p99 * 1.5) off = true;
      });
      if (off) pin.push(a, b, c);
    }
    const T0 = P.T0 || (P.T0 = new Tree(V, I0)), DB = [];
    for (const [t, u, v, w] of samples(V1, I1, Math.round(n / 2), rand)) {
      const a = I1[t * 3] * 3, b = I1[t * 3 + 1] * 3, c = I1[t * 3 + 2] * 3, r = T0.near(V1[a] * u + V1[b] * v + V1[c] * w, V1[a + 1] * u + V1[b + 1] * v + V1[c + 1] * w, V1[a + 2] * u + V1[b + 2] * v + V1[c + 2] * w);
      DB.push(Math.sqrt(r.d));
    }
    const k0 = P.look === false ? { looks: 0, at: [], pin: [] } : tears(P, T0, T1, Math.round(Math.min(9e4, Math.max(n, I0.length / 8))), rand);
    for (const x of k0.pin) pin.push(x);
    const o = { d99: Math.max(pct(D, 0.99), pct(DV, 0.99), pct(DB, 0.99)) / tol, pin, dmax: Math.max(pct(D, 0.9995), pct(DV, 1), pct(DB, 1)) / tol, bad: [] };
    if (o.d99 > 1) o.bad.push("shape");
    if (o.dmax > 3) o.bad.push("spot");
    o.tears = k0.looks ? k0.at.length / 3 / k0.looks : 0;
    if (o.tears > (P.tear || 15e-5)) o.bad.push("tear");
    P.groups.forEach((g, i) => {
      const a = pct(R[i], 0.95), b = pct(R[i], 0.99), c = Math.max(pct(R[i], 0.998), pct(RV[i], 0.9995));
      o[g.name] = [a, b, c];
      if (a > g.p95 || b > g.p99 || c > g.p99 * 2) o.bad.push(g.name);
    });
    return o;
  }
  var area = (V, I) => {
    let s = 0;
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2];
      s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    }
    return s;
  };
  function follow(P, V1, X1, I1) {
    const { V, X, S, groups } = P, T = P.T0 || (P.T0 = new Tree(V, P.I0)), seen = new Uint8Array(V.length / 3), id = [], from = [], w = [], G2 = (n) => groups.find((g) => g.name === n), N = G2("NORMAL"), B = G2("BONES");
    for (const i of I1) {
      if (seen[i]) continue;
      seen[i] = 1;
      let same = true;
      for (let k = 0; k < 3; k++) if (V1[i * 3 + k] !== V[i * 3 + k]) same = false;
      if (same) {
        for (let k = i * S; k < i * S + S; k++) if (X1[k] !== X[k]) {
          same = false;
          break;
        }
      }
      if (same) continue;
      if (Math.sqrt(T.near(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2]).d) > 0.9 * P.tol) {
        for (let k = 0; k < 3; k++) V1[i * 3 + k] = V[i * 3 + k];
        for (let k = i * S; k < i * S + S; k++) X1[k] = X[k];
        continue;
      }
      const o = i * S, nn = N ? [X[o + N.at], X[o + N.at + 1], X[o + N.at + 2]] : [], r = T.near(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2], ...nn);
      let q = r.t < 0 ? [i, i, i] : [P.I0[r.t * 3], P.I0[r.t * 3 + 1], P.I0[r.t * 3 + 2]], u = r.t < 0 ? [1, 0, 0] : [r.u, r.v, r.w];
      const at = (k) => X[q[0] * S + k] * u[0] + X[q[1] * S + k] * u[1] + X[q[2] * S + k] * u[2];
      let tri = r.t;
      if (B) {
        const far = (v2) => {
          let d = 0;
          for (let k = B.at; k < B.at + B.dim; k++) d += (X[v2 * S + k] - X[o + k]) ** 2;
          return d;
        }, stiff = P.R && P.R[i], lim = stiff ? 1e-6 : 0.0225;
        if (Math.max(far(q[0]), far(q[1]), far(q[2])) > lim) {
          let best = 1e30;
          tri = -1;
          const own = (q0) => far(q0) <= lim, reach = 4 * ((V1[i * 3] - V[i * 3]) ** 2 + (V1[i * 3 + 1] - V[i * 3 + 1]) ** 2 + (V1[i * 3 + 2] - V[i * 3 + 2]) ** 2) + 1e-20;
          T.within(V1[i * 3], V1[i * 3 + 1], V1[i * 3 + 2], void 0, 0, 0, reach, (h) => {
            if (h.d < best && own(P.I0[h.t * 3]) && own(P.I0[h.t * 3 + 1]) && own(P.I0[h.t * 3 + 2])) {
              best = h.d;
              tri = h.t;
              q = [P.I0[h.t * 3], P.I0[h.t * 3 + 1], P.I0[h.t * 3 + 2]];
              u = [h.u, h.v, h.w];
            }
          });
          if (tri < 0) {
            q = [i, i, i];
            u = [1, 0, 0];
          }
        }
      }
      const cr = (f) => {
        const e = [0, 1, 2].map((k) => f(1, k) - f(0, k)), g = [0, 1, 2].map((k) => f(2, k) - f(0, k)), n = [e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]], l = Math.hypot(...n) || 1;
        return n.map((x2) => x2 / l);
      };
      let off = 0;
      if (tri >= 0) {
        const m2 = cr((c, k) => V[q[c] * 3 + k]);
        for (let k = 0; k < 3; k++) off += (V1[i * 3 + k] - V[q[0] * 3 + k] * u[0] - V[q[1] * 3 + k] * u[1] - V[q[2] * 3 + k] * u[2]) * m2[k];
      }
      for (const g of groups) {
        if (g.name === "NORMAL") {
          const k = o + g.at, l = Math.hypot(X1[k], X1[k + 1], X1[k + 2]);
          for (let j = 0; j < 3; j++) X1[k + j] = l > 1e-6 ? X1[k + j] / l : X[k + j];
        } else if (g.name === "COLOR") for (let k = o + g.at; k < o + g.at + g.dim; k++) X1[k] = Math.max(0, X1[k]);
        else if (g.name === "BONES") for (let k = g.at; k < g.at + g.dim; k++) X1[o + k] = at(k);
        else if (/^pose/i.test(g.name)) {
          const m2 = off ? cr((c, k) => X[q[c] * S + g.at + k]) : [0, 0, 0];
          for (let k = 0; k < 3; k++) X1[o + g.at + k] = at(g.at + k) + m2[k] * off / P.tol;
        } else if (g.name !== "UV") for (let k = o + g.at; k < o + g.at + g.dim; k++) X1[k] = X[k];
      }
      id.push(i);
      from.push(...q);
      w.push(...u);
    }
    const m = id.length, v = new Float32Array(m * 3), x = new Float32Array(m * S);
    id.forEach((i, k) => {
      for (let j = 0; j < 3; j++) v[k * 3 + j] = V1[i * 3 + j];
      for (let j = 0; j < S; j++) x[k * S + j] = X1[i * S + j];
    });
    return { id: Uint32Array.from(id), V: v, X: x, from: Uint32Array.from(from), w: Float32Array.from(w) };
  }
  var placed = (V, m, n = 3, d = "V") => {
    if (!m) return V;
    const o = V.slice();
    for (let k = 0; k < m.id.length; k++) for (let j = 0; j < n; j++) o[m.id[k] * n + j] = m[d][k * n + j];
    return o;
  };
  function dress(A, m, groups, S, onto = A) {
    if (!m) return onto;
    const B = { ...onto }, G2 = (n) => groups.find((g) => g.name === n), put = (k, g, div = 1) => {
      if (!A[k] || !g) return;
      const d = Float32Array.from(onto[k].d), n = A[k].n;
      for (let i = 0; i < m.id.length; i++) for (let j = 0; j < n; j++) d[m.id[i] * n + j] = m.X[i * S + g.at + j] / div;
      B[k] = { d, n };
    };
    B.POSITION = { d: placed(onto.POSITION.d, m), n: 3 };
    put("NORMAL", G2("NORMAL"));
    put("TEXCOORD_0", G2("UV"), (G2("UV") || {}).scale || 1);
    put("COLOR_0", G2("COLOR"));
    if (B.COLOR_0 && B.COLOR_0 !== A.COLOR_0) {
      let hi = 1;
      for (const x of A.COLOR_0.d) if (x > hi) hi = x;
      const d = B.COLOR_0.d;
      for (let i = 0; i < d.length; i++) if (d[i] > hi) d[i] = hi;
    }
    if (A.JOINTS_0) {
      const J = Float32Array.from(onto.JOINTS_0.d), W = Float32Array.from(onto.WEIGHTS_0.d);
      for (let i = 0; i < m.id.length; i++) {
        const s = /* @__PURE__ */ new Map();
        let t = 0;
        for (let c = 0; c < 3; c++) {
          const v = m.from[i * 3 + c], k = m.w[i * 3 + c];
          if (!k) continue;
          let q = 0;
          for (let j = 0; j < 4; j++) q += A.WEIGHTS_0.d[v * 4 + j];
          for (let j = 0; j < 4; j++) {
            const w = A.WEIGHTS_0.d[v * 4 + j] * k / (q || 1);
            if (w) s.set(A.JOINTS_0.d[v * 4 + j], (s.get(A.JOINTS_0.d[v * 4 + j]) || 0) + w);
          }
        }
        const e = [...s].sort((a, b) => b[1] - a[1]).slice(0, 4);
        for (const x of e) t += x[1];
        for (let j = 0; j < 4; j++) {
          J[m.id[i] * 4 + j] = e[j] ? e[j][0] : 0;
          W[m.id[i] * 4 + j] = e[j] ? e[j][1] / t : 0;
        }
      }
      B.JOINTS_0 = { d: J, n: 4 };
      B.WEIGHTS_0 = { d: W, n: 4 };
    }
    return B;
  }
  function attempt(P, job, { I, lock, e, boost, target }) {
    const { V, X, S, I0, groups, tol } = P, ext = MeshoptSimplifier.getScale(V, 3), W = [];
    groups.forEach((g, i) => {
      if (g.sim) for (let k = 0; k < g.dim; k++) W.push(g.w * boost[i] * tol / ext);
    });
    const goal = Math.min(target || 0, I.length), flags = ["ErrorAbsolute", ...job.flags || []];
    let I1, V1 = V, X1 = X, moved = null;
    if (P.move) {
      V1 = V.slice();
      X1 = X.slice();
      const i = I.slice(), [n] = MeshoptSimplifier.simplifyWithUpdate(i, V1, 3, X1, S, W, lock, goal, e, flags);
      I1 = i.slice(0, n);
      if (P.plane) {
        for (let v = 0; v < P.plane.mid.length; v++) if (P.plane.mid[v]) V1[v * 3 + P.plane.ax] = P.plane.c;
      }
      if (n < I0.length) moved = follow(P, V1, X1, I1);
    } else [I1] = MeshoptSimplifier.simplifyWithAttributes(I, V, 3, X, S, W, lock, goal, e, flags);
    if (I1.length >= I0.length) return { I: I1, same: true, bad: ["nothing to take"], pin: [] };
    const r = I1.length ? inspect(P, I0, I1, tol, job, V1, X1) : { bad: ["empty"], pin: [] };
    r.area = I1.length ? area(V1, I1) / (P.A0 || (P.A0 = area(V, I0))) : 0;
    if (r.area < 0.98 && !P.loose) r.bad.push("area");
    return { ...r, I: I1, moved };
  }
  function firstCut(P, { I, lock, target }) {
    const ext = MeshoptSimplifier.getScale(P.V, 3), W = [];
    for (const g of P.groups) if (g.sim) for (let k = 0; k < g.dim; k++) W.push(g.w * 0.5 * P.tol / ext);
    return MeshoptSimplifier.simplifyWithAttributes(I, P.V, 3, P.X, P.S, W, lock, target, 0.15 * P.tol, ["ErrorAbsolute", "Sparse"])[0];
  }
  function lookOver(P, { I, moved, count, seed }) {
    const T0 = P.T0 || (P.T0 = new Tree(P.V, P.I0));
    return tears(P, T0, new Tree(placed(P.V, moved), I), count, rng(seed));
  }
  var inline = { size: 1, async load() {
  }, async run(P, job, kind, a) {
    return kind === "cut" ? firstCut(P, a) : kind === "over" ? lookOver(P, a) : attempt(P, job, a);
  } };
  async function reduceAll(job, pool = inline, say = () => {
  }) {
    await MeshoptSimplifier.ready;
    const out = [], own = /* @__PURE__ */ new Map(), q = job.weld || 1e-6, shared = /* @__PURE__ */ new Set(), key = (V, i) => Math.round(V[i * 3] / q) + "," + Math.round(V[i * 3 + 1] / q) + "," + Math.round(V[i * 3 + 2] / q);
    if (job.prims.length > 1) job.prims.forEach((p, pi) => {
      const s = new Uint8Array(p.V.length / 3);
      for (const i of p.I) if (!s[i]) {
        s[i] = 1;
        const k = key(p.V, i), o = own.get(k);
        if (o === void 0) own.set(k, pi);
        else if (o !== pi) shared.add(k);
      }
    });
    own.clear();
    for (const p of job.prims) {
      const t0 = Date.now(), { V, tol } = p, I0 = p.I, n = V.length / 3, lock = Uint8Array.from(p.L), P = { V, X: p.X, S: p.stride, I0, groups: p.groups, tol, loose: p.loose, look: p.look, tear: p.tear, move: p.move, plane: p.plane, R: p.R }, N = Math.max(1, pool.size), tries = [], boost = P.groups.map(() => 1), target = p.target ? Math.floor(p.target) * 3 : 0;
      let best = null, I = I0;
      if (shared.size) {
        for (let i = 0; i < n; i++) if (shared.has(key(V, i))) lock[i] = 1;
      }
      const lock0 = lock.slice();
      if (p.mirror && !p.keep && I0.length >= 1200) {
        const ext = MeshoptSimplifier.getScale(V, 3), h = half(P, ext);
        if (h) {
          const [r] = await reduceAll({ ...job, prims: [{ ...p, I: h.I, L: lock, plane: h.plane, mirror: false, target: p.target ? Math.ceil(p.target / 2) : 0 }] }, pool, say), w = r.ok ? h.whole(r) : { ...r, I: I0 };
          out.push({ ...w, from: I0.length / 3, to: w.I.length / 3, mirrored: true, ms: Date.now() - t0 });
          continue;
        }
      }
      if (I0.length >= 3 * (job.min || 60) && !p.keep) {
        const big = I0.length > 15e4 && N > 1;
        if (big) {
          P.T0 = new Tree(V, I0);
          await pool.load(P, job);
        }
        const crew = big ? pool : inline, wide = big ? N : 1, dense = 3 * (job.dense || 6e5);
        if (I0.length > dense) {
          I = await cut(P, I0, lock, dense, crew, wide);
          tries.push(["first cut", I.length / 3, ((Date.now() - t0) / 1e3).toFixed(1) + " s"]);
          say(`first cut: ${I0.length / 3} to ${I.length / 3} triangles`);
        }
        let e = (p.start || 1) * (p.move ? 1.4 : 1) * tol, spots = 0, pinned = 0, fail = null;
        for (let k = 0; k < (job.rounds || (p.move ? 15 : 11)); k++) {
          const E = Array.from({ length: wide }, (_, i) => e * 0.62 ** i), R = await Promise.all(E.map((x2) => crew.run(P, job, "try", { I, lock, e: x2, boost, target })));
          let w = R.findIndex((r2) => !r2.bad.length);
          R.forEach((r2, i) => {
            if (w < 0 || i <= w) tries.push([+(E[i] / tol).toFixed(2), r2.I.length / 3, r2.bad.join("+") || "ok"]);
          });
          say(`${(I0.length / 3).toLocaleString("en")} triangles: trying ${(R[Math.max(0, w)].I.length / 3).toLocaleString("en")}`);
          if (w >= 0 && best && R[w].I.length >= best.I.length) break;
          if (w >= 0) {
            best = { ...R[w], e: E[w] };
            if (!big || w === 0 && !fail || best.I.length <= target * 1.02 || k > 5) break;
            fail = w ? R[w - 1] : fail;
            if (!fail || fail.bad.some((b) => b === "shape" || b === "area" || b === "empty" || b.startsWith("pose"))) break;
          }
          const r = best ? fail : R[R.length - 1], x = best ? best.e * 1.45 : E[E.length - 1];
          if (r.same) {
            if (!best && wide > 1 && e > 0.02 * tol) {
              e *= 0.62 ** wide;
              continue;
            }
            break;
          }
          const has = (b) => r.bad.includes(b), only = !(has("spot") && spots++) && !has("shape") && !has("area") && !has("empty") && r.pin.length && r.pin.length < I0.length * 0.05;
          if (only) {
            for (const i of r.pin) lock[i] = 1;
            pinned++;
          }
          const geo = r.bad.some((b) => b.startsWith("pose") || b === "shape" || b === "spot" || b === "area" || b === "empty");
          P.groups.forEach((g, i) => {
            if (has(g.name)) boost[i] *= Math.min(4, Math.max(1.5, 1.2 * Math.max(r[g.name][0] / g.p95, r[g.name][1] / g.p99, r[g.name][2] / g.p99 / 2)));
          });
          if (best) {
            e = x;
            fail = null;
            best.again = (best.again || 0) + 1;
            if (best.again > 1) break;
            continue;
          }
          e = x * (only ? 0.97 : geo ? p.move && wide < 2 ? 0.75 : 0.62 : 0.85);
          if (wide > 1 && !only) e *= 1.3;
        }
      }
      if (best && I0.length > 6e4 && P.look !== false) for (let k = 0; k < 3; k++) {
        const crew = I0.length > 15e4 && N > 1 ? pool : inline, m = crew === inline ? 1 : N, Q = await Promise.all(Array.from({ length: m }, (_, i) => crew.run(P, job, "over", { I: best.I, moved: best.moved, count: Math.round(Math.min(9e5, I0.length) / m), seed: 501 + k * 31 + i }))), at = Q.flatMap((q2) => q2.at), looks = Q.reduce((s, q2) => s + q2.looks, 0);
        best.tears = at.length / 3 / Math.max(1, looks);
        if (!at.length) break;
        if (k === 2) {
          tries.push(["tears left", at.length / 3]);
          break;
        }
        const c2 = tol * 5, cell = /* @__PURE__ */ new Map(), key2 = (x, y, z) => x + "," + y + "," + z;
        for (let i = 0; i < at.length; i += 3) {
          const q2 = key2(Math.floor(at[i] / c2), Math.floor(at[i + 1] / c2), Math.floor(at[i + 2] / c2));
          if (!cell.has(q2)) cell.set(q2, []);
          cell.get(q2).push(i);
        }
        let held = 0;
        for (const v of new Set(I)) {
          if (lock[v]) continue;
          const a = Math.floor(V[v * 3] / c2), b = Math.floor(V[v * 3 + 1] / c2), d = Math.floor(V[v * 3 + 2] / c2);
          near: for (let x = -1; x < 2; x++) for (let y = -1; y < 2; y++) for (let z = -1; z < 2; z++) for (const i of cell.get(key2(a + x, b + y, d + z)) || []) if (Math.hypot(V[v * 3] - at[i], V[v * 3 + 1] - at[i + 1], V[v * 3 + 2] - at[i + 2]) < c2) {
            lock[v] = 1;
            held++;
            break near;
          }
        }
        const r = await crew.run(P, job, "try", { I, lock, e: best.e, boost, target });
        say(`mending ${at.length / 3} tiny gaps`);
        tries.push(["mend", r.I.length / 3, `${at.length / 3} gaps, ${held} corners held` + (r.bad.length ? ", refused: " + r.bad.join("+") : "")]);
        if (r.bad.length) break;
        best = { ...r, e: best.e };
      }
      if (p.move && !p.keep && I0.length >= 3 * (job.min || 60) && (!best || I0.length < 9e4)) {
        const [q2] = await reduceAll({ ...job, prims: [{ ...p, L: lock0, move: false, mirror: false }] }, pool, () => {
        });
        if (q2.ok && (!best || q2.to * 3 < best.I.length)) {
          out.push({ ...q2, tries: [...tries, ["in place", q2.to, "better"]], ms: Date.now() - t0 });
          continue;
        }
      }
      const Z = best ? best.I : I0, c = best && { ...best };
      if (c) for (const k of ["I", "pin", "e", "again", "bad", "moved"]) delete c[k];
      out.push({ I: Z, moved: best ? best.moved : null, from: I0.length / 3, to: Z.length / 3, ok: !!best, tries, check: c, ms: Date.now() - t0 });
    }
    return out;
  }
  async function cut(P, I0, lock, goal, crew, wide) {
    const nT = I0.length / 3;
    if (wide < 2 || nT < 15e5) return crew.run(P, {}, "cut", { I: I0, lock, target: goal });
    const V = P.V, lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let i = 0; i < V.length; i++) {
      const k = i % 3;
      if (V[i] < lo[k]) lo[k] = V[i];
      if (V[i] > hi[k]) hi[k] = V[i];
    }
    let ax = 0;
    for (let k = 1; k < 3; k++) if (hi[k] - lo[k] > hi[ax] - lo[ax]) ax = k;
    const H = new Uint32Array(4096), bin = (t) => Math.min(4095, Math.max(0, Math.floor(((V[I0[t * 3] * 3 + ax] + V[I0[t * 3 + 1] * 3 + ax] + V[I0[t * 3 + 2] * 3 + ax]) / 3 - lo[ax]) / (hi[ax] - lo[ax]) * 4096))), parts = wide * 2, cutAt = new Uint8Array(4096);
    for (let t = 0; t < nT; t++) H[bin(t)]++;
    for (let b = 0, s = 0; b < 4096; b++) {
      cutAt[b] = Math.min(parts - 1, Math.floor(s / nT * parts));
      s += H[b];
    }
    const rm = MeshoptSimplifier.generatePositionRemap(V, 3), of = new Int16Array(V.length / 3).fill(-1), L = Uint8Array.from(lock), cnt = new Uint32Array(parts), pt = new Uint8Array(nT), rim = new Uint8Array(V.length / 3);
    for (let t = 0; t < nT; t++) {
      const p = pt[t] = cutAt[bin(t)];
      cnt[p]++;
      for (let k = 0; k < 3; k++) {
        const v = rm[I0[t * 3 + k]];
        if (of[v] < 0) of[v] = p;
        else if (of[v] !== p) rim[v] = 1;
      }
    }
    for (let i = 0; i < L.length; i++) if (rim[rm[i]]) L[i] = 1;
    const S = Array.from(cnt, (c) => new Uint32Array(c * 3)), w = new Uint32Array(parts);
    for (let t = 0; t < nT; t++) {
      const p = pt[t], a = S[p], k = w[p];
      a[k] = I0[t * 3];
      a[k + 1] = I0[t * 3 + 1];
      a[k + 2] = I0[t * 3 + 2];
      w[p] += 3;
    }
    const R = await Promise.all(S.map((I) => crew.run(P, {}, "cut", { I, lock: L, target: Math.floor(goal / parts / 3) * 3 }))), n = R.reduce((a, r) => a + r.length, 0), out = new Uint32Array(n);
    let o = 0;
    for (const r of R) {
      out.set(r, o);
      o += r.length;
    }
    return out;
  }
  function snap({ V, I, glass, ds, dirs, res, eps, seed, part = 0, of = 1 }) {
    const n = I.length / 3, nV = V.length / 3, seen = new Uint8Array(n), Z = new Float32Array(res * res), S = new Float32Array(nV * 3), g = Math.PI * (3 - Math.sqrt(5)), c = [0, 0, 0], lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (const i of I) for (let k = 0; k < 3; k++) {
      const x = V[i * 3 + k];
      if (x < lo[k]) lo[k] = x;
      if (x > hi[k]) hi[k] = x;
    }
    for (let k = 0; k < 3; k++) c[k] = (lo[k] + hi[k]) / 2;
    let any = false;
    for (let t = 0; t < n && !any; t++) any = !!glass[t];
    for (let q = part; q < dirs; q += of) {
      const y = 1 - (q + 0.5) * 2 / dirs, r = Math.sqrt(1 - y * y), d = [Math.cos(g * q + seed) * r, y, Math.sin(g * q + seed) * r], a = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]], l = Math.hypot(...a), u = a.map((x) => x / l), v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
      let R = 1e-12;
      for (let i = 0; i < nV; i++) {
        const X = V[i * 3] - c[0], Y = V[i * 3 + 1] - c[1], W = V[i * 3 + 2] - c[2], A = X * u[0] + Y * u[1] + W * u[2], B = X * v[0] + Y * v[1] + W * v[2];
        S[i * 3] = A;
        S[i * 3 + 1] = B;
        S[i * 3 + 2] = X * d[0] + Y * d[1] + W * d[2];
      }
      for (const i of I) R = Math.max(R, Math.abs(S[i * 3]), Math.abs(S[i * 3 + 1]));
      const k = (res / 2 - 1) / R, h = res / 2;
      Z.fill(-1e30);
      for (let pass = 0; pass < 2; pass++) for (let t = 0; t < n; t++) {
        if (pass ? seen[t] : glass[t]) continue;
        const i = I[t * 3] * 3, j = I[t * 3 + 1] * 3, m = I[t * 3 + 2] * 3, ax = S[i] * k + h, ay = S[i + 1] * k + h, bx = S[j] * k + h, by = S[j + 1] * k + h, cx = S[m] * k + h, cy = S[m + 1] * k + h, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (Math.abs(D) < 1e-9 || D < 0 && !ds[t]) continue;
        const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(res - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(res - 1, Math.floor(Math.max(ay, by, cy) - 0.5));
        if (x1 < x0 || y1 < y0) continue;
        const az = S[i + 2], zb = S[j + 2] - az, zc = S[m + 2] - az, vx = (cy - ay) / D, vy = -(cx - ax) / D, wx = -(by - ay) / D, wy = (bx - ax) / D;
        row: for (let Y = y0; Y <= y1; Y++) for (let X = x0; X <= x1; X++) {
          const px = X + 0.5 - ax, py = Y + 0.5 - ay, b = px * vx + py * vy, e = px * wx + py * wy;
          if (b < 0 || e < 0 || b + e > 1) continue;
          const z = az + b * zb + e * zc, o = Y * res + X;
          if (pass) {
            if (z >= Z[o] - eps) {
              seen[t] = 1;
              break row;
            }
          } else if (z > Z[o]) Z[o] = z;
        }
      }
    }
    return seen;
  }
  var kept = null;
  function look({ V, I, glass, ds, seen, unit: unit2, eps, dirs, seed, part, of, big, quick }) {
    const n = I.length / 3, D = [], turn2 = seed * 1.7, g = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < dirs; i++) {
      const y = 1 - (i + 0.5) * 2 / dirs, r = Math.sqrt(1 - y * y);
      D.push([Math.cos(g * i + turn2) * r + 1e-9, y + 1e-9, Math.sin(g * i + turn2) * r + 1e-9]);
    }
    const T = kept && big && kept.seed === seed && kept.n === n ? kept.T : new Tree(V, I);
    kept = big ? { seed, n, T } : null;
    T.ds = ds;
    T.way = 1;
    const rand = rng(seed + part * 997), out = new Uint8Array(n), PT = [[0.34, 0.33, 0.33], [0.9, 0.05, 0.05], [0.05, 0.9, 0.05], [0.05, 0.05, 0.9], [0.48, 0.48, 0.04], [0.04, 0.48, 0.48], [0.48, 0.04, 0.48]];
    let j0 = 0;
    const B = 2048;
    for (let t0 = part * B; t0 < n; t0 += of * B) for (let t = t0; t < Math.min(n, t0 + B); t++) {
      if (seen[t]) {
        out[t] = 1;
        continue;
      }
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      let nx = T.N[t * 3], ny = T.N[t * 3 + 1], nz = T.N[t * 3 + 2];
      const l = Math.hypot(nx, ny, nz);
      if (!l) continue;
      nx /= l;
      ny /= l;
      nz /= l;
      const ar = l / 2 / unit2, m = ar < 0.04 ? 1 : ar < 0.3 || quick ? 4 : Math.min(24, PT.length + Math.floor(ar) * 2);
      let ok = false;
      for (let s = 0; s < m && !ok; s++) {
        let u, v, w;
        if (s < PT.length) [u, v, w] = PT[s];
        else {
          u = rand();
          v = rand();
          if (u + v > 1) {
            u = 1 - u;
            v = 1 - v;
          }
          w = 1 - u - v;
        }
        const x = V[a] * u + V[b] * v + V[c] * w, y = V[a + 1] * u + V[b + 1] * v + V[c + 1] * w, z = V[a + 2] * u + V[b + 2] * v + V[c + 2] * w;
        const few = m === 1 || s >= 10, q = few ? dirs >> 2 : dirs;
        for (let j = -1; j < q && !ok; j++) {
          const jj = j < 0 ? j0 : few ? j * 4 + (t + s & 3) : j, d = D[jj], k = d[0] * nx + d[1] * ny + d[2] * nz;
          if (Math.abs(k) < 0.04) continue;
          const e = k > 0 ? eps : -eps;
          if (T.ray(x + nx * e, y + ny * e, z + nz * e, d[0], d[1], d[2], true, glass) === Infinity) {
            ok = true;
            j0 = jj;
          }
        }
      }
      if (ok) out[t] = 1;
    }
    return out;
  }
  async function hidden(poses, meshes, { size, dirs = 40, say = () => {
  }, pool = null } = {}) {
    await MeshoptSimplifier.ready;
    if (poses.length > 3) {
      const V = poses[0], N2 = V.length / 3, r = rng(3), A = Array.from({ length: 700 }, () => [Math.floor(r() * N2), Math.floor(r() * N2)]), sig = (V2) => A.map(([a, b]) => Math.hypot(V2[a * 3] - V2[b * 3], V2[a * 3 + 1] - V2[b * 3 + 1], V2[a * 3 + 2] - V2[b * 3 + 2])), S = poses.map(sig), use = [0], near = S.map(() => Infinity);
      while (use.length < 14) {
        const l = S[use[use.length - 1]];
        let far = -1;
        S.forEach((s, i) => {
          let d = 0;
          for (let k = 0; k < s.length; k++) d += Math.abs(s[k] - l[k]);
          near[i] = Math.min(near[i], d / s.length);
          if (far < 0 || near[i] > near[far]) far = i;
        });
        if (near[far] < size * 2e-4) break;
        use.push(far);
      }
      poses = use.map((i) => poses[i]);
    }
    const off = [0];
    for (const m of meshes) off.push(off[off.length - 1] + m.I.length / 3);
    const n = off[off.length - 1], I = new Uint32Array(n * 3), glass = new Uint8Array(n), ds = new Uint8Array(n), seen = new Uint8Array(n);
    meshes.forEach((m, k) => {
      I.set(m.I, off[k] * 3);
      if (m.glass) glass.fill(1, off[k], off[k + 1]);
      if (m.double || m.glass) ds.fill(1, off[k], off[k + 1]);
      if (m.skip) seen.fill(1, off[k], off[k + 1]);
    });
    const eps = size * 3e-5, unit2 = (size * 0.012) ** 2;
    const N = pool ? pool.size * 4 : 1, big = pool && n > 6e4;
    for (let pi = 0; pi < poses.length; pi++) {
      {
        const a2 = { V: poses[pi], I, glass, ds, dirs: n > 3e5 ? 36 : pi ? 80 : 240, res: n > 3e5 ? 640 : 512, eps: size * 2e-4, seed: pi * 0.7 };
        if (big) for (const s of await Promise.all(Array.from({ length: pool.size }, (_, i) => pool.run(null, null, "snap", { ...a2, part: i, of: pool.size })))) for (let t = 0; t < n; t++) seen[t] |= s[t];
        else {
          const s = snap(a2);
          for (let t = 0; t < n; t++) seen[t] |= s[t];
        }
      }
      const a = { V: poses[pi], I, glass, ds, unit: unit2, eps, dirs: pi > 1 ? 16 : dirs, quick: pi > 1, seed: 11 + pi, big };
      if (big) {
        const P = await Promise.all(Array.from({ length: N }, (_, i) => pool.run(null, null, "see", { ...a, seen, part: i, of: N })));
        for (const s of P) for (let t = 0; t < n; t++) seen[t] |= s[t];
      } else seen.set(look({ ...a, seen, part: 0, of: 1 }));
      say(`looking for hidden parts: pose ${pi + 1} of ${poses.length}`);
    }
    const V0 = poses[0], rm = MeshoptSimplifier.generatePositionRemap(V0, 3), keep = Uint8Array.from(seen);
    for (let ring = 0; ring < (n > 2e5 ? 2 : 1); ring++) {
      const near = new Uint8Array(V0.length / 3);
      for (let t = 0; t < n; t++) if (keep[t]) for (let k = 0; k < 3; k++) near[rm[I[t * 3 + k]]] = 1;
      for (let t = 0; t < n; t++) if (!keep[t] && (near[rm[I[t * 3]]] || near[rm[I[t * 3 + 1]]] || near[rm[I[t * 3 + 2]]])) keep[t] = 1;
    }
    const TA = [];
    let back = 0;
    for (let round = 0; round < 4; round++) {
      let bad = 0;
      const cutI = () => {
        let c = 0;
        for (let t = 0; t < n; t++) c += keep[t];
        const J2 = new Uint32Array(c * 3), G3 = new Uint8Array(c), E2 = new Uint8Array(c);
        c = 0;
        for (let t = 0; t < n; t++) if (keep[t]) {
          J2.set(I.subarray(t * 3, t * 3 + 3), c * 3);
          E2[c] = ds[t];
          G3[c++] = glass[t];
        }
        return [J2, G3, E2];
      }, [J, G2, E] = cutI();
      if (J.length === I.length) break;
      poses.forEach((V, pi) => {
        const A = poses.length < 4 ? TA[pi] || (TA[pi] = new Tree(V, I)) : new Tree(V, I), B = new Tree(V, J);
        A.ds = ds;
        B.ds = E;
        A.way = B.way = -1;
        const r = rng(101 + round * 7 + pi), lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
        for (const i of I) for (let k = 0; k < 3; k++) {
          const x = V[i * 3 + k];
          if (x < lo[k]) lo[k] = x;
          if (x > hi[k]) hi[k] = x;
        }
        const R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
        for (let i = 0; i < Math.max(2500, 5e4 / poses.length); i++) {
          const z = r() * 2 - 1, f = r() * 6.2832, q = Math.sqrt(1 - z * z), o = [(lo[0] + hi[0]) / 2 + q * Math.cos(f) * R, (lo[1] + hi[1]) / 2 + q * Math.sin(f) * R, (lo[2] + hi[2]) / 2 + z * R], d = [0, 1, 2].map((k) => lo[k] + (hi[k] - lo[k]) * r() - o[k]);
          for (const [ga, gb] of [[null, null], [glass, G2]]) {
            const a = A.ray(...o, ...d, false, ga), h = A.hit, b = B.ray(...o, ...d, false, gb);
            if (Math.abs(a - b) > 1e-4 && h >= 0) {
              if (!keep[h]) {
                keep[h] = 1;
                bad++;
              }
            }
          }
        }
      });
      back += bad;
      if (!bad) break;
    }
    return { keep: meshes.map((m, k) => keep.slice(off[k], off[k + 1])), hidden: n - keep.reduce((a, b) => a + b, 0), back };
  }

  // src/reduce/bake.mjs
  function bake({ w: W, h: H, V, N, n2, U, hi, lo, nm, tan, y0: Y0 = 0, y1: Y1 = H }) {
    const R = Y1 - Y0, A = new Float32Array(W * R * 3), hit = new Uint8Array(W * R), out = new Uint8Array(W * R * 3), o3 = Y0 * W * 3;
    let clash = 0, cover = 0, wide = 0;
    const P = new Uint16Array(W * R * 3), lo3 = [1e30, 1e30, 1e30];
    let ext = 0;
    for (let i = 0; i < V.length; i++) if (V[i] < lo3[i % 3]) lo3[i % 3] = V[i];
    for (let i = 0; i < V.length; i++) ext = Math.max(ext, V[i] - lo3[i % 3]);
    const qp = 65e3 / (ext || 1);
    function raster(I, px, N2, tan2) {
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], ax = U[a * 2] * W - 0.5, ay = U[a * 2 + 1] * H - 0.5, bx = U[b * 2] * W - 0.5, by = U[b * 2 + 1] * H - 0.5, cx = U[c * 2] * W - 0.5, cy = U[c * 2 + 1] * H - 0.5, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
        if (Math.abs(D) < 1e-9) continue;
        const e1 = [V[b * 3] - V[a * 3], V[b * 3 + 1] - V[a * 3 + 1], V[b * 3 + 2] - V[a * 3 + 2]], e2 = [V[c * 3] - V[a * 3], V[c * 3 + 1] - V[a * 3 + 1], V[c * 3 + 2] - V[a * 3 + 2]], T = [0, 1, 2].map((k) => (e1[k] * (cy - ay) - e2[k] * (by - ay)) / D), B = [0, 1, 2].map((k) => (e2[k] * (bx - ax) - e1[k] * (cx - ax)) / D);
        const x0 = Math.floor(Math.min(ax, bx, cx) - 0.5), x1 = Math.ceil(Math.max(ax, bx, cx) + 0.5), y0 = Math.floor(Math.min(ay, by, cy) - 0.5), y1 = Math.ceil(Math.max(ay, by, cy) + 0.5), pad = 0.75 * Math.max(Math.abs(bx - ax), Math.abs(cx - ax), Math.abs(cx - bx), Math.abs(by - ay), Math.abs(cy - ay), Math.abs(cy - by)) / Math.abs(D);
        for (let y = y0; y <= y1; y++) {
          const yy = (y % H + H) % H;
          if (yy < Y0 || yy >= Y1) continue;
          for (let x = x0; x <= x1; x++) {
            let v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D, q = 1 - v - w;
            if (q < -pad || v < -pad || w < -pad) continue;
            const inside = q >= 0 && v >= 0 && w >= 0, i = (yy - Y0) * W + (x % W + W) % W;
            if (!inside && hit[i] & px.bit) continue;
            if (!inside) {
              q = Math.max(q, 0);
              v = Math.max(v, 0);
              w = Math.max(w, 0);
              const s = q + v + w;
              q /= s;
              v /= s;
              w /= s;
            }
            const n = [0, 1, 2].map((k) => N2[a * 3 + k] * q + N2[b * 3 + k] * v + N2[c * 3 + k] * w), l = Math.hypot(...n) || 1;
            n[0] /= l;
            n[1] /= l;
            n[2] /= l;
            let T1 = T, B1 = B;
            if (tan2) {
              T1 = [0, 1, 2].map((k) => tan2[a * 4 + k] * q + tan2[b * 4 + k] * v + tan2[c * 4 + k] * w);
              const g = -(tan2[a * 4 + 3] || 1);
              B1 = [(n[1] * T1[2] - n[2] * T1[1]) * g, (n[2] * T1[0] - n[0] * T1[2]) * g, (n[0] * T1[1] - n[1] * T1[0]) * g];
            }
            px.put(i, n, T1, B1, inside, [0, 1, 2].map((k) => (V[a * 3 + k] * q + V[b * 3 + k] * v + V[c * 3 + k] * w - lo3[k]) * qp));
          }
        }
      }
    }
    function frame(n, T, B) {
      let d = n[0] * T[0] + n[1] * T[1] + n[2] * T[2], t = [T[0] - n[0] * d, T[1] - n[1] * d, T[2] - n[2] * d], l = Math.hypot(...t) || 1;
      t = t.map((x) => x / l);
      let b = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]];
      if (b[0] * B[0] + b[1] * B[1] + b[2] * B[2] > 0) b = b.map((x) => -x);
      return [t, b];
    }
    raster(hi, { bit: 1, put(i, n, T, B, inside, p) {
      if (inside || !(hit[i] & 1)) P.set(p, i * 3);
      if (nm) {
        const [t, b] = frame(n, T, B), x = nm[o3 + i * 3] / 127.5 - 1, y = nm[o3 + i * 3 + 1] / 127.5 - 1, z = Math.max(0.05, nm[o3 + i * 3 + 2] / 127.5 - 1);
        n = [0, 1, 2].map((k) => t[k] * x + b[k] * y + n[k] * z);
        const l = Math.hypot(...n) || 1;
        n = n.map((v) => v / l);
      }
      if (inside) {
        if (hit[i] & 4 && A[i * 3] * n[0] + A[i * 3 + 1] * n[1] + A[i * 3 + 2] * n[2] < 0.9) clash++;
        else if (!(hit[i] & 4)) cover++;
        hit[i] |= 5;
      } else hit[i] |= 1;
      A[i * 3] = n[0];
      A[i * 3 + 1] = n[1];
      A[i * 3 + 2] = n[2];
    } }, n2 || N);
    for (let i = 0; i < W * R; i++) {
      out[i * 3] = out[i * 3 + 1] = 128;
      out[i * 3 + 2] = 255;
    }
    let flat = 0, done = 0;
    raster(lo, { bit: 2, put(i, n, T, B, inside, p) {
      hit[i] |= 2;
      if (!(hit[i] & 1)) return;
      if (Math.hypot(P[i * 3] - p[0], P[i * 3 + 1] - p[1], P[i * 3 + 2] - p[2]) > 65e3 * 6e-3) {
        wide++;
        return;
      }
      const [t, b] = frame(n, T, B), h = [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
      let x = h[0] * t[0] + h[1] * t[1] + h[2] * t[2], y = h[0] * b[0] + h[1] * b[1] + h[2] * b[2], z = h[0] * n[0] + h[1] * n[1] + h[2] * n[2];
      done++;
      if (z < 0.1) flat++;
      if (z < 0.35) {
        const k = Math.max(0, z + 0.25) / 0.6;
        x *= k;
        y *= k;
        z = 0.35;
      }
      const l = Math.hypot(x, y, z);
      out[i * 3] = Math.round((x / l + 1) * 127.5);
      out[i * 3 + 1] = Math.round((y / l + 1) * 127.5);
      out[i * 3 + 2] = Math.round((z / l + 1) * 127.5);
    } }, N, tan);
    return { map: out, cover, clash, steep: flat, done, wide };
  }
  function tangents(V, N, U, I) {
    const n = V.length / 3, A = new Float64Array(n * 3), S = new Float64Array(n), O = new Float32Array(n * 4);
    for (let t = 0; t < I.length; t += 3) {
      const v = [I[t], I[t + 1], I[t + 2]], e = (i, j) => [0, 1, 2].map((k) => V[v[j] * 3 + k] - V[v[i] * 3 + k]), e1 = e(0, 1), e2 = e(0, 2), u1 = U[v[1] * 2] - U[v[0] * 2], v1 = U[v[1] * 2 + 1] - U[v[0] * 2 + 1], u2 = U[v[2] * 2] - U[v[0] * 2], v2 = U[v[2] * 2 + 1] - U[v[0] * 2 + 1], D = u1 * v2 - u2 * v1;
      if (Math.abs(D) < 1e-14) continue;
      const T = [0, 1, 2].map((k) => (e1[k] * v2 - e2[k] * v1) / D), B = [0, 1, 2].map((k) => (e2[k] * u1 - e1[k] * u2) / D);
      for (let c = 0; c < 3; c++) {
        const i = v[c], m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]], d = T[0] * m[0] + T[1] * m[1] + T[2] * m[2], x = T.map((q, k) => q - m[k] * d), l = Math.hypot(...x) || 1, a = e(c, (c + 1) % 3), b = e(c, (c + 2) % 3), w = Math.acos(Math.max(-1, Math.min(1, (a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b) || 1))));
        for (let k = 0; k < 3; k++) A[i * 3 + k] += x[k] / l * w;
        S[i] -= w * Math.sign((m[1] * x[2] - m[2] * x[1]) * B[0] + (m[2] * x[0] - m[0] * x[2]) * B[1] + (m[0] * x[1] - m[1] * x[0]) * B[2]);
      }
    }
    for (let i = 0; i < n; i++) {
      const m = [N[i * 3], N[i * 3 + 1], N[i * 3 + 2]];
      let x = [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], l = Math.hypot(...x);
      if (l < 1e-9) {
        x = Math.abs(m[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      }
      const d = x[0] * m[0] + x[1] * m[1] + x[2] * m[2];
      x = x.map((q, k) => q - m[k] * d);
      l = Math.hypot(...x) || 1;
      for (let k = 0; k < 3; k++) O[i * 4 + k] = x[k] / l;
      O[i * 4 + 3] = S[i] < 0 ? -1 : 1;
    }
    return O;
  }
  async function bakeAll(a, pool) {
    const n = pool ? pool.size * 2 : 1, B = await Promise.all(Array.from({ length: n }, (_, i) => {
      const b = { ...a, y0: Math.floor(a.h * i / n), y1: Math.floor(a.h * (i + 1) / n) };
      return pool ? pool.run(null, null, "bake", b) : bake(b);
    })), sum = (k) => B.reduce((s, b) => s + b[k], 0), map = new Uint8Array(a.w * a.h * 3);
    let o = 0;
    for (const b of B) {
      map.set(b.map, o);
      o += b.map.length;
    }
    return { map, cover: sum("cover") / (a.w * a.h), clash: sum("clash") / Math.max(1, sum("cover")), steep: sum("steep") / Math.max(1, sum("done")), astray: sum("wide") / Math.max(1, sum("done")) };
  }

  // src/reduce/prep.mjs
  var LEVELS = { lossless: 4e-4, close: 8e-4, game: 2e-3, far: 6e-3 };
  var clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function weld(A, I, size) {
    const n = A.POSITION.d.length / 3, cols = [["POSITION", 1 / (size * 1e-6)], ["NORMAL", 200], ["TEXCOORD_0", 16384], ["TEXCOORD_1", 16384], ["COLOR_0", 255], ["JOINTS_0", 1], ["WEIGHTS_0", 255], ...Object.keys(A).filter((k) => k[0] === "_").map((k) => [k, 255])].filter(([k]) => A[k]), W = cols.reduce((s, [k]) => s + A[k].n, 0), K = new Int32Array(n * W);
    let c = 0;
    for (const [k, s] of cols) {
      const { d, n: m } = A[k];
      for (let j = 0; j < m; j++, c++) for (let i = 0; i < n; i++) K[i * W + c] = Math.round(d[i * m + j] * s);
    }
    let cap = 1;
    while (cap < n * 2) cap *= 2;
    const T = new Int32Array(cap).fill(-1), to = new Uint32Array(n), first = new Uint32Array(n);
    let u = 0;
    for (let i = 0; i < n; i++) {
      let h = 2166136261;
      for (let j = i * W; j < i * W + W; j++) {
        h = Math.imul(h ^ K[j], 16777619);
        h ^= h >>> 15;
      }
      h = Math.imul(h ^ h >>> 13, 1540483477) >>> 0;
      let s = h & cap - 1;
      for (; ; ) {
        const q = T[s];
        if (q < 0) {
          T[s] = u;
          first[u] = i;
          to[i] = u++;
          break;
        }
        const f = first[q];
        let same = true;
        for (let j = 0; j < W; j++) if (K[f * W + j] !== K[i * W + j]) {
          same = false;
          break;
        }
        if (same) {
          to[i] = q;
          break;
        }
        s = s + 1 & cap - 1;
      }
    }
    const B = {};
    for (const k in A) {
      const { d, n: m } = A[k], e = new Float32Array(u * m);
      for (let i = 0; i < u; i++) for (let j = 0; j < m; j++) e[i * m + j] = d[first[i] * m + j];
      B[k] = { d: e, n: m };
    }
    const J = new Uint32Array(I.length);
    let w = 0;
    const nT = I.length / 3;
    cap = 1;
    while (cap < nT * 2) cap *= 2;
    const H = new Int32Array(cap).fill(-1);
    for (let t = 0; t < nT; t++) {
      let a = to[I[t * 3]], b = to[I[t * 3 + 1]], d = to[I[t * 3 + 2]];
      if (a === b || b === d || a === d) continue;
      while (a > b || a > d) [a, b, d] = [b, d, a];
      let h = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663) ^ Math.imul(d, 83492791)) & cap - 1, dup = false;
      while (H[h] >= 0) {
        const q = H[h] * 3;
        if (J[q] === a && J[q + 1] === b && J[q + 2] === d) {
          dup = true;
          break;
        }
        h = h + 1 & cap - 1;
      }
      if (dup) continue;
      H[h] = w / 3;
      J[w++] = a;
      J[w++] = b;
      J[w++] = d;
    }
    return { A: B, I: J.slice(0, w), gone: nT - w / 3 };
  }
  function normals(V, I, size) {
    const n = V.length / 3, m = /* @__PURE__ */ new Map(), id = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      const k = Math.round(V[i * 3] / size * 1e6) + "," + Math.round(V[i * 3 + 1] / size * 1e6) + "," + Math.round(V[i * 3 + 2] / size * 1e6);
      let q = m.get(k);
      if (q === void 0) m.set(k, q = m.size);
      id[i] = q;
    }
    const S = new Float64Array(m.size * 3), N = new Float32Array(n * 3);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (let k = 0; k < 3; k++) {
        const q = id[I[t + k]] * 3;
        S[q] += x;
        S[q + 1] += y;
        S[q + 2] += z;
      }
    }
    for (let i = 0; i < n; i++) {
      const q = id[i] * 3, l = Math.hypot(S[q], S[q + 1], S[q + 2]) || 1;
      for (let k = 0; k < 3; k++) N[i * 3 + k] = S[q + k] / l;
    }
    return N;
  }
  function bends(A) {
    if (!A.JOINTS_0) return false;
    const W = A.WEIGHTS_0.d;
    let c = 0;
    for (let i = 0; i < W.length; i += 4) {
      const s = W[i] + W[i + 1] + W[i + 2] + W[i + 3];
      if (Math.max(W[i], W[i + 1], W[i + 2], W[i + 3]) < 0.98 * s) c++;
    }
    return c > 2e-3 * W.length / 4;
  }
  function randomPoses(A, piv, count = 3, deg = 35) {
    let s = 5;
    const r = () => {
      s = Math.imul(s ^ s >>> 15, 2246822519) + 1 | 0;
      return ((s ^ s >>> 13) >>> 0) / 4294967296;
    }, V = A.POSITION.d, J = A.JOINTS_0.d, W = A.WEIGHTS_0.d, n = V.length / 3, out = [];
    for (let q = 0; q < count; q++) {
      const M = piv.map(() => {
        let x = r() - 0.5, y = r() - 0.5, z = r() - 0.5;
        const l = Math.hypot(x, y, z) || 1;
        x /= l;
        y /= l;
        z /= l;
        const a = deg / 57.3 * (r() < 0.5 ? -1 : 1), c = Math.cos(a), k = 1 - c, h = Math.sin(a);
        return [c + x * x * k, x * y * k - z * h, x * z * k + y * h, y * x * k + z * h, c + y * y * k, y * z * k - x * h, z * x * k - y * h, z * y * k + x * h, c + z * z * k];
      }), P = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        let t = 0;
        for (let k = 0; k < 4; k++) t += W[i * 4 + k];
        for (let k = 0; k < 4; k++) {
          const w = W[i * 4 + k] / (t || 1);
          if (!w) continue;
          const b = J[i * 4 + k], R = M[b], p = piv[b], x = V[i * 3] - p[0], y = V[i * 3 + 1] - p[1], z = V[i * 3 + 2] - p[2];
          for (let c = 0; c < 3; c++) P[i * 3 + c] += w * (R[c * 3] * x + R[c * 3 + 1] * y + R[c * 3 + 2] * z + p[c]);
        }
      }
      out.push(P);
    }
    return out;
  }
  function primJob(A, I, { tol, rough = 0.8, waive = false, poses = null, start = 1, target = 0, keep = false, loose = false, ease = 1, bent = [60, 110], uv = [0.7, 1.8, 4.5], move = false, mirror = false }) {
    const V = A.POSITION.d, n = V.length / 3, G2 = [], k = clamp(0.15 + (rough - 0.4) / 0.4 * 0.85, 0.15, 1);
    G2.push(waive ? ["NORMAL", A.NORMAL.d, 3, 28 / bent[0], bent[0], bent[1]] : ["NORMAL", A.NORMAL.d, 3, 7 / k, 6 * k, 16 * k]);
    if (A.TEXCOORD_0) {
      const U = A.TEXCOORD_0.d;
      let s = 0, d = 0;
      for (let t = 0; t < I.length; t += 3) {
        const a = I[t], b = I[t + 1], c = I[t + 2], ux = V[b * 3] - V[a * 3], uy = V[b * 3 + 1] - V[a * 3 + 1], uz = V[b * 3 + 2] - V[a * 3 + 2], vx = V[c * 3] - V[a * 3], vy = V[c * 3 + 1] - V[a * 3 + 1], vz = V[c * 3 + 2] - V[a * 3 + 2];
        s += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
        d += Math.abs((U[b * 2] - U[a * 2]) * (U[c * 2 + 1] - U[a * 2 + 1]) - (U[b * 2 + 1] - U[a * 2 + 1]) * (U[c * 2] - U[a * 2]));
      }
      if (d > 1e-12 && s > 0) {
        const q = Math.sqrt(s / d) / tol;
        G2.push(["UV", U.map((x) => x * q), 2, ...uv, q]);
      }
    }
    if (A.COLOR_0) {
      let c = A.COLOR_0.d;
      if (A.COLOR_0.n !== 4) {
        const m = A.COLOR_0.n;
        c = new Float32Array(n * 4).fill(1);
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) c[i * 4 + j] = A.COLOR_0.d[i * m + j];
      }
      G2.push(["COLOR", c, 4, 12 / Math.sqrt(k), 0.04 * Math.sqrt(k), 0.11 * Math.sqrt(k)]);
    }
    for (const k2 of ["_DETAIL", "_REGION"]) if (A[k2]) G2.push([k2.slice(1), A[k2].d, A[k2].n, 6, 0.06, 0.18]);
    if (A._FOLD) {
      const a = Float32Array.from(A._FOLD.d, Math.abs).sort(), q = Math.max(1e-6, a[Math.floor(a.length * 0.98)] || 0);
      G2.push(["FOLD", A._FOLD.d.map((x) => clamp(x / q, -2, 2)), 1, 3, 0.15, 0.5]);
    }
    const L = new Uint8Array(n);
    let R = null;
    if (A.JOINTS_0) {
      const W = A.WEIGHTS_0.d;
      R = new Uint8Array(n);
      for (let i = 0; i < n; i++) if (Math.max(W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]) > 0.995 * (W[i * 4] + W[i * 4 + 1] + W[i * 4 + 2] + W[i * 4 + 3])) R[i] = 1;
    }
    if (A.JOINTS_0) {
      const J = A.JOINTS_0.d, W = A.WEIGHTS_0.d, E = new Float32Array(n * 6);
      let lo = 1e9, hi = -1e9;
      const code = (b, c) => Math.sin(b * 78.233 + c * 37.719 + 1) * 0.7;
      for (let i = 0; i < n; i++) {
        let t = 0;
        for (let j = 0; j < 4; j++) t += W[i * 4 + j];
        for (let c = 0; c < 6; c++) {
          let x = 0;
          for (let j = 0; j < 4; j++) x += code(J[i * 4 + j], c) * W[i * 4 + j] / (t || 1);
          E[i * 6 + c] = x;
          if (!c) {
            lo = Math.min(lo, x);
            hi = Math.max(hi, x);
          }
        }
      }
      if (hi - lo > 1e-4) G2.push(["BONES", E, 6, 25, 0.03, 0.08]);
      const top = (i) => {
        let b = 0;
        for (let j = 1; j < 4; j++) if (W[i * 4 + j] > W[i * 4 + b]) b = j;
        return [J[i * 4 + b], W[i * 4 + b] > 0.995];
      };
      for (let t = 0; t < I.length; t += 3) {
        const [a, ra] = top(I[t]), [b, rb] = top(I[t + 1]), [c, rc] = top(I[t + 2]);
        if ((a !== b || b !== c) && (ra || rb || rc)) L[I[t]] = L[I[t + 1]] = L[I[t + 2]] = 1;
      }
    }
    (poses || []).forEach((P, i) => {
      const Q = P.map((x) => x / tol);
      G2.push([i < 2 ? "POSE" + i : "pose" + i, Q, 3, 0.4, 1.2, 3]);
    });
    const S = G2.reduce((s, g) => s + g[2], 0), X = new Float32Array(n * S), groups = [];
    let at = 0;
    for (const [name, d, dim, w, p95, p99, scale] of G2) {
      for (let i = 0; i < n; i++) for (let j = 0; j < dim; j++) X[i * S + at + j] = d[i * dim + j];
      groups.push({ sim: !name.startsWith("pose"), name, at, dim, w, p95: p95 * ease, p99: p99 * ease, scale });
      at += dim;
    }
    return { V, I, X, L, stride: S, groups, tol, start, target, keep, loose, move, mirror, R };
  }
  function bySize(V, I, lim) {
    const n = V.length / 3, m = /* @__PURE__ */ new Map(), id = new Uint32Array(n), up = [];
    const root = (a) => {
      while (up[a] !== a) a = up[a] = up[up[a]];
      return a;
    };
    for (let i = 0; i < n; i++) {
      const k = V[i * 3].toFixed(5) + "," + V[i * 3 + 1].toFixed(5) + "," + V[i * 3 + 2].toFixed(5);
      let q = m.get(k);
      if (q === void 0) {
        m.set(k, q = m.size);
        up.push(q);
      }
      id[i] = q;
    }
    for (let t = 0; t < I.length; t += 3) {
      const a = root(id[I[t]]), b = root(id[I[t + 1]]), c = root(id[I[t + 2]]);
      up[b] = a;
      up[root(c)] = root(a);
    }
    const box = /* @__PURE__ */ new Map();
    for (const i of I) {
      const r = root(id[i]);
      let b = box.get(r);
      if (!b) box.set(r, b = [1e30, 1e30, 1e30, -1e30, -1e30, -1e30]);
      for (let k = 0; k < 3; k++) {
        const x = V[i * 3 + k];
        if (x < b[k]) b[k] = x;
        if (x > b[k + 3]) b[k + 3] = x;
      }
    }
    const small = /* @__PURE__ */ new Set();
    for (const [r, b] of box) if (Math.max(b[3] - b[0], b[4] - b[1], b[5] - b[2]) < lim) small.add(r);
    const A = [], B = [];
    for (let t = 0; t < I.length; t += 3) (small.has(root(id[I[t]])) ? B : A).push(I[t], I[t + 1], I[t + 2]);
    return [Uint32Array.from(A), Uint32Array.from(B)];
  }

  // src/reduce/crisp.mjs
  function eig(a) {
    let m = [[a[0], a[1], a[2]], [a[1], a[3], a[4]], [a[2], a[4], a[5]]], v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let it = 0; it < 24; it++) {
      let p = 0, q = 1;
      if (Math.abs(m[0][2]) > Math.abs(m[p][q])) q = 2;
      if (Math.abs(m[1][2]) > Math.abs(m[p][q])) {
        p = 1;
        q = 2;
      }
      if (Math.abs(m[p][q]) < 1e-18) break;
      const th = (m[q][q] - m[p][p]) / (2 * m[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) {
        const x = m[k][p], y = m[k][q];
        m[k][p] = c * x - s * y;
        m[k][q] = s * x + c * y;
      }
      for (let k = 0; k < 3; k++) {
        const x = m[p][k], y = m[q][k];
        m[p][k] = c * x - s * y;
        m[q][k] = s * x + c * y;
        const u = v[k][p], w = v[k][q];
        v[k][p] = c * u - s * w;
        v[k][q] = s * u + c * w;
      }
    }
    return [0, 1, 2].map((i) => ({ l: m[i][i], v: [v[0][i], v[1][i], v[2][i]] })).sort((x, y) => x.l - y.l);
  }
  var dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  var cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  var unit = (a) => {
    const l = Math.hypot(...a) || 1;
    return a.map((x) => x / l);
  };
  function find(V, I, size, lim) {
    const nT = I.length / 3, rm = MeshoptSimplifier.generatePositionRemap(V, 3), tol = size * lim, F = new Float32Array(nT * 3), C = new Float32Array(nT * 3), ar = new Float32Array(nT);
    let total = 0;
    for (let t = 0; t < nT; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, u = [0, 1, 2].map((k) => V[b + k] - V[a + k]), v = [0, 1, 2].map((k) => V[c + k] - V[a + k]), n = cross(u, v), l = Math.hypot(...n) || 1e-30;
      ar[t] = l / 2;
      total += l / 2;
      for (let k = 0; k < 3; k++) {
        F[t * 3 + k] = n[k] / l;
        C[t * 3 + k] = (V[a + k] + V[b + k] + V[c + k]) / 3;
      }
    }
    const nb = new Int32Array(nT * 3).fill(-1), E = /* @__PURE__ */ new Map(), nV = V.length / 3;
    for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
      const a = rm[I[t * 3 + k]], b = rm[I[t * 3 + (k + 1) % 3]], key = a < b ? a * nV + b : b * nV + a, o = E.get(key);
      if (o === void 0) E.set(key, t * 3 + k);
      else if (o >= 0) {
        nb[t * 3 + k] = Math.floor(o / 3);
        nb[o] = t;
        E.set(key, -1);
      }
    }
    E.clear();
    const step = Math.sqrt(total / nT) * 1.5;
    let S = F.slice(), Q = new Float32Array(nT * 3);
    for (let it = 0, n = Math.min(24, Math.max(2, Math.round((size * 6e-3 / step) ** 1.3))); it < n; it++) {
      for (let t = 0; t < nT; t++) {
        let x = S[t * 3] * ar[t], y = S[t * 3 + 1] * ar[t], z = S[t * 3 + 2] * ar[t];
        for (let k = 0; k < 3; k++) {
          const o = nb[t * 3 + k];
          if (o < 0) continue;
          const d = S[t * 3] * S[o * 3] + S[t * 3 + 1] * S[o * 3 + 1] + S[t * 3 + 2] * S[o * 3 + 2];
          if (d < 0.82) continue;
          x += S[o * 3] * ar[o];
          y += S[o * 3 + 1] * ar[o];
          z += S[o * 3 + 2] * ar[o];
        }
        const l = Math.hypot(x, y, z) || 1;
        Q[t * 3] = x / l;
        Q[t * 3 + 1] = y / l;
        Q[t * 3 + 2] = z / l;
      }
      [S, Q] = [Q, S];
    }
    Q = null;
    const s3 = (t) => [S[t * 3], S[t * 3 + 1], S[t * 3 + 2]], c3 = (t) => [C[t * 3], C[t * 3 + 1], C[t * 3 + 2]], of = new Int32Array(nT).fill(-1), shapes = [], mark = new Int32Array(nT).fill(-1), queue = new Int32Array(nT);
    let stamp = 0, planes = 0, cylinders = 0;
    const calm = new Float32Array(nT);
    for (let t = 0; t < nT; t++) {
      let d = 1;
      for (let k = 0; k < 3; k++) {
        const o = nb[t * 3 + k];
        if (o >= 0) d = Math.min(d, dot(s3(t), s3(o)));
      }
      calm[t] = d;
    }
    const order = Uint32Array.from({ length: nT }, (_, i) => i).sort((a, b) => calm[b] - calm[a]), minA = size * size * 12e-4;
    const grow = (seed, fits, max = nT) => {
      stamp++;
      let h = 0, e = 0;
      queue[e++] = seed;
      mark[seed] = stamp;
      while (h < e && e < max) {
        const t = queue[h++];
        for (let k = 0; k < 3; k++) {
          const o = nb[t * 3 + k];
          if (o < 0 || mark[o] === stamp || of[o] >= 0) continue;
          if (!fits(o)) continue;
          mark[o] = stamp;
          queue[e++] = o;
        }
      }
      return queue.slice(0, e);
    };
    const mean = (R, f) => {
      const m = [0, 0, 0];
      let w = 0;
      for (const t of R) {
        const p = f(t);
        w += ar[t];
        for (let k = 0; k < 3; k++) m[k] += p[k] * ar[t];
      }
      return m.map((x) => x / w);
    }, cov = (R, f, m) => {
      const c = [0, 0, 0, 0, 0, 0];
      let w = 0;
      for (const t of R) {
        const p = f(t), x = p[0] - m[0], y = p[1] - m[1], z = p[2] - m[2], a = ar[t];
        w += a;
        c[0] += a * x * x;
        c[1] += a * x * y;
        c[2] += a * x * z;
        c[3] += a * y * y;
        c[4] += a * y * z;
        c[5] += a * z * z;
      }
      return c.map((x) => x / w);
    }, areaOf = (R) => {
      let s = 0;
      for (const t of R) s += ar[t];
      return s;
    };
    const tried = new Uint8Array(nT), cs = Math.cos(9 / 57.3);
    let goes = 0;
    for (const seed of order) {
      if (of[seed] >= 0 || tried[seed] || calm[seed] < 0.996) continue;
      if (++goes > 2500) break;
      let n = s3(seed), c = c3(seed), R = null, ok = true;
      for (let it = 0; it < 4; it++) {
        const d = dot(n, c);
        R = grow(seed, (o) => S[o * 3] * n[0] + S[o * 3 + 1] * n[1] + S[o * 3 + 2] * n[2] > cs && Math.abs(C[o * 3] * n[0] + C[o * 3 + 1] * n[1] + C[o * 3 + 2] * n[2] - d) < tol * (it ? 1 : 0.6));
        if (!it) for (const t of R) tried[t] = 1;
        if (areaOf(R) < minA * (it ? 1 : 0.25)) {
          ok = false;
          break;
        }
        c = mean(R, c3);
        const e = eig(cov(R, c3, c));
        const q2 = e[0].v;
        n = dot(q2, n) < 0 ? q2.map((x) => -x) : q2;
      }
      for (const t of R) tried[t] = 1;
      if (!ok) continue;
      const ax = unit(cross(Math.abs(n[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0], n)), ay = cross(n, ax);
      let xx = 1e-20, xy = 0, yy = 1e-20, a = 0, b = 0, p = 0, q = 0, w = 0, rs = 0;
      for (const t of R) {
        const d = c3(t).map((x2, k) => x2 - c[k]), x = dot(d, ax), y = dot(d, ay), m = s3(t), u = dot(m, ax), v = dot(m, ay), g = ar[t];
        xx += g * x * x;
        xy += g * x * y;
        yy += g * y * y;
        a += g * x * u;
        b += g * y * u;
        p += g * x * v;
        q += g * y * v;
        w += g;
        rs += g * dot(d, n) ** 2;
      }
      const D = xx * yy - xy * xy, s1 = Math.hypot(a * yy - b * xy, b * xx - a * xy) / D, s2 = Math.hypot(p * yy - q * xy, q * xx - p * xy) / D, reach = 1.8 * Math.sqrt((xx + yy) / w / 1), turnBy = Math.max(s1, s2) * reach * 57.3;
      if (turnBy > 3.2 || Math.sqrt(rs / w) > tol * 0.45) continue;
      for (const t of R) of[t] = shapes.length;
      shapes.push({ flat: 1, n, c, d: dot(n, c) });
      planes++;
    }
    for (let i = 0; i < shapes.length; i++) for (let j = 0; j < i; j++) {
      const a = shapes[i], b = shapes[j];
      if (b.into !== void 0 || dot(a.n, b.n) < 0.9992 || Math.abs(dot(a.c, b.n) - b.d) > tol * 0.5 || Math.abs(dot(b.c, a.n) - a.d) > tol * 0.5) continue;
      a.into = j;
      Object.assign(a, { n: b.n, d: b.d });
      planes--;
      break;
    }
    for (const r0 of [size * 0.1, size * 0.04]) {
      tried.fill(0);
      goes = 0;
      for (const seed of order) {
        if (of[seed] >= 0 || tried[seed] || calm[seed] < 0.97) continue;
        const c0 = c3(seed), patch = grow(seed, (o) => (C[o * 3] - c0[0]) ** 2 + (C[o * 3 + 1] - c0[1]) ** 2 + (C[o * 3 + 2] - c0[2]) ** 2 < r0 * r0);
        for (const t of patch) if ((C[t * 3] - c0[0]) ** 2 + (C[t * 3 + 1] - c0[1]) ** 2 + (C[t * 3 + 2] - c0[2]) ** 2 < r0 * r0 / 16) tried[t] = 1;
        if (patch.length < 24) continue;
        if (++goes > 900) break;
        let R = patch, T = null;
        for (let it = 0; it < 5; it++) {
          const e = eig(cov(R, s3, [0, 0, 0]));
          if (e[1].l < e[0].l * (it ? 5 : 2.2) || e[0].l > 0.02) {
            T = null;
            break;
          }
          const x = e[0].v, u = unit(cross(Math.abs(x[0]) < 0.7 ? [1, 0, 0] : [0, 1, 0], x)), v = cross(x, u);
          let m = [0, 0, 0, 0, 0, 0], b = [0, 0, 0], w2 = 0;
          for (const t of R) {
            const p = c3(t).map((z2, k) => z2 - c0[k]), X = dot(p, u), Y = dot(p, v), z = X * X + Y * Y, g = ar[t];
            m[0] += g * X * X;
            m[1] += g * X * Y;
            m[2] += g * X;
            m[3] += g * Y * Y;
            m[4] += g * Y;
            m[5] += g;
            b[0] += g * X * z;
            b[1] += g * Y * z;
            b[2] += g * z;
            w2 += g;
          }
          const det = m[0] * (m[3] * m[5] - m[4] * m[4]) - m[1] * (m[1] * m[5] - m[4] * m[2]) + m[2] * (m[1] * m[4] - m[3] * m[2]);
          if (Math.abs(det) < 1e-30) {
            T = null;
            break;
          }
          const A = (b[0] * (m[3] * m[5] - m[4] * m[4]) - m[1] * (b[1] * m[5] - m[4] * b[2]) + m[2] * (b[1] * m[4] - m[3] * b[2])) / det, B = (m[0] * (b[1] * m[5] - m[4] * b[2]) - b[0] * (m[1] * m[5] - m[4] * m[2]) + m[2] * (m[1] * b[2] - b[1] * m[2])) / det, K = (b[2] - A * m[2] - B * m[4]) / w2, r = Math.sqrt(Math.max(0, K + A * A / 4 + B * B / 4));
          if (!(r > size * 6e-3 && r < size * 0.6)) {
            T = null;
            break;
          }
          T = { x, u, v, r, o: [0, 1, 2].map((k) => c0[k] + u[k] * A / 2 + v[k] * B / 2) };
          const f = (o) => {
            const p = [C[o * 3] - T.o[0], C[o * 3 + 1] - T.o[1], C[o * 3 + 2] - T.o[2]], h = dot(p, x), q = [p[0] - x[0] * h, p[1] - x[1] * h, p[2] - x[2] * h], l = Math.hypot(...q) || 1;
            return Math.abs(l - r) < tol && Math.abs(q[0] * S[o * 3] + q[1] * S[o * 3 + 1] + q[2] * S[o * 3 + 2]) / l > 0.965;
          };
          if (!f(seed)) {
            T = null;
            break;
          }
          R = grow(seed, f);
          if (areaOf(R) < minA * 0.5) {
            T = null;
            break;
          }
        }
        if (!T || areaOf(R) < minA) continue;
        const bins = new Uint8Array(36);
        let rs = 0, ax = 0, w = 0, lo = 1e30, hi = -1e30;
        for (const t of R) {
          const p = c3(t).map((z, k) => z - T.o[k]), X = dot(p, T.u), Y = dot(p, T.v), h = dot(p, T.x);
          bins[Math.floor((Math.atan2(Y, X) / 6.28319 + 0.5) * 35.99)] = 1;
          rs += ar[t] * (Math.hypot(X, Y) - T.r) ** 2;
          ax += ar[t] * dot(s3(t), T.x) ** 2;
          w += ar[t];
          lo = Math.min(lo, h);
          hi = Math.max(hi, h);
        }
        const arc = bins.reduce((a, b) => a + b, 0) * 10;
        if (arc < 70 || Math.sqrt(rs / w) > tol * 0.5 || Math.sqrt(ax / w) > 0.09 || hi - lo < T.r * 0.15) continue;
        {
          const h0 = (lo + hi) / 2, hh = (hi - lo) / 2 || 1, n = 8, A = Array.from({ length: n }, () => new Float64Array(n + 2));
          let r2 = 0, a2 = 0;
          for (const t of R) {
            const p = c3(t).map((z, k) => z - T.o[k]), X = dot(p, T.u), Y = dot(p, T.v), l = Math.hypot(X, Y) || 1, h = (dot(p, T.x) - h0) / hh, c = X / l, s = Y / l, b = [1, h, h * h, c, s, h * c, h * s, c * c - s * s], e = l - T.r, q = dot(s3(t), T.x), g = ar[t];
            r2 += g * e * e;
            a2 += g * q * q;
            for (let i = 0; i < n; i++) {
              for (let j = 0; j < n; j++) A[i][j] += g * b[i] * b[j];
              A[i][n] += g * b[i] * e;
              A[i][n + 1] += g * b[i] * q;
            }
          }
          const rhs = A.map((r) => [r[n], r[n + 1]]);
          for (let i = 0; i < n; i++) A[i][i] += 1e-9 * w;
          for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) {
            if (k === i) continue;
            const f = A[k][i] / A[i][i];
            for (let j = i; j < n + 2; j++) A[k][j] -= f * A[i][j];
          }
          let sr = 0, sa = 0;
          for (let i = 0; i < n; i++) {
            sr += A[i][n] / A[i][i] * rhs[i][0];
            sa += A[i][n + 1] / A[i][i] * rhs[i][1];
          }
          if (sr / w > (tol * 0.16) ** 2 || sa / w > 0.035 ** 2) continue;
        }
        for (const t of R) {
          of[t] = shapes.length;
          tried[t] = 1;
        }
        shapes.push(T);
        cylinders++;
      }
    }
    return shapes.length ? { of, shapes, planes, cylinders, tol } : null;
  }
  function crisp(V, N, I, size, lim = 4e-3) {
    const lite = I.length > 18e4 ? MeshoptSimplifier.simplify(I, V, 3, 15e4, size * lim * 0.25, ["ErrorAbsolute"])[0] : I, f = find(V, lite, size, lim);
    if (!f) return null;
    let of = f.of;
    const { shapes, planes, cylinders, tol } = f, nT = I.length / 3, nV = V.length / 3, rm = MeshoptSimplifier.generatePositionRemap(V, 3), ar = new Float32Array(nT);
    let total = 0;
    {
      const T = lite === I ? null : new Tree(V, lite), o = new Int32Array(nT).fill(-1);
      for (let t = 0; t < nT; t++) {
        const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3, ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, x = (V[a] + V[b] + V[c]) / 3, y = (V[a + 1] + V[b + 1] + V[c + 1]) / 3, z = (V[a + 2] + V[b + 2] + V[c + 2]) / 3;
        ar[t] = Math.hypot(nx, ny, nz) / 2;
        total += ar[t];
        if (!T) {
          o[t] = of[t];
          continue;
        }
        const r = T.near(x, y, z, nx, ny, nz);
        if (r.t >= 0 && r.d < tol * tol) o[t] = of[r.t];
      }
      of = o;
    }
    const touch = /* @__PURE__ */ new Map(), free = new Uint8Array(nV), one = new Int32Array(nV).fill(-1);
    for (let t = 0; t < nT; t++) for (let k = 0; k < 3; k++) {
      const v = rm[I[t * 3 + k]], s = of[t];
      if (s < 0) free[v] = 1;
      else if (one[v] < 0) one[v] = s;
      else if (one[v] !== s) {
        const q = touch.get(v) || touch.set(v, /* @__PURE__ */ new Set([one[v]])).get(v);
        q.add(s);
      }
    }
    const far = new Float32Array(nV).fill(1e9), band = size * 5e-3;
    let front = [];
    for (let v = 0; v < nV; v++) if (free[v]) {
      far[v] = 0;
      front.push(v);
    }
    const adj = new Uint32Array(nV + 1);
    for (let t = 0; t < nT * 3; t++) adj[rm[I[t]] + 1]++;
    for (let i = 0; i < nV; i++) adj[i + 1] += adj[i];
    const at = adj.slice(), inc = new Uint32Array(nT * 3);
    for (let t = 0; t < nT * 3; t++) inc[at[rm[I[t]]]++] = Math.floor(t / 3);
    while (front.length) {
      const nx = [];
      for (const v of front) for (let q = adj[v]; q < adj[v + 1]; q++) for (let k = 0; k < 3; k++) {
        const o = rm[I[inc[q] * 3 + k]];
        if (o === v) continue;
        const d = far[v] + Math.hypot(V[v * 3] - V[o * 3], V[v * 3 + 1] - V[o * 3 + 1], V[v * 3 + 2] - V[o * 3 + 2]);
        if (d < far[o] - 1e-12 && d < band) {
          far[o] = d;
          nx.push(o);
        }
      }
      front = nx;
    }
    const P = V.slice(), G2 = N.slice();
    let moved = 0, sum = 0, cnt = 0;
    const onto = (p, s) => {
      if (s.flat) {
        const d = dot(p, s.n) - s.d;
        return [p[0] - s.n[0] * d, p[1] - s.n[1] * d, p[2] - s.n[2] * d];
      }
      const q = p.map((x, k) => x - s.o[k]), h = dot(q, s.x), r = q.map((x, k) => x - s.x[k] * h), l = Math.hypot(...r) || 1;
      return [0, 1, 2].map((k) => s.o[k] + s.x[k] * h + r[k] / l * s.r);
    }, dirAt = (p, s) => {
      if (s.flat) return s.n;
      const q = p.map((x, k) => x - s.o[k]), h = dot(q, s.x);
      return unit(q.map((x, k) => x - s.x[k] * h));
    };
    const to = /* @__PURE__ */ new Map();
    for (let v = 0; v < nV; v++) {
      if (rm[v] !== v || one[v] < 0) continue;
      const S2 = touch.get(v), p = [V[v * 3], V[v * 3 + 1], V[v * 3 + 2]], f2 = Math.min(1, far[v] / band), w = f2 * f2 * (3 - 2 * f2);
      if (!w) continue;
      let q = p;
      if (S2) {
        for (let i = 0; i < 12; i++) for (const s of S2) q = onto(q, shapes[s]);
        if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > tol * 2) q = p;
      } else q = onto(p, shapes[one[v]]);
      const m = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) * w;
      moved = Math.max(moved, m);
      sum += m;
      cnt++;
      to.set(v, [p.map((x, k) => x + (q[k] - x) * w), S2 ? 0 : w, shapes[one[v]]]);
    }
    for (let v = 0; v < nV; v++) {
      const r = to.get(rm[v]);
      if (!r) continue;
      const [q, w, s] = r;
      P.set(q, v * 3);
      if (!w) continue;
      let d = dirAt(q, s);
      const n = [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]];
      if (dot(d, n) < 0) d = d.map((x) => -x);
      if (dot(d, n) < 0.5) continue;
      G2.set(unit(n.map((x, k) => x + (d[k] - x) * w)), v * 3);
    }
    let inside = 0;
    for (let t = 0; t < nT; t++) if (of[t] >= 0) inside += ar[t];
    return { V: P, N: G2, of, info: { planes, cylinders, moved: moved / size, mean: sum / Math.max(1, cnt) / size, share: inside / total } };
  }

  // src/reduce/vendor/meshopt_encoder.mjs
  var MeshoptEncoder = (function() {
    var wasm = "b9H79Tebbbe9ok9Geueu9Geub9Gbb9Gruuuuuuueu9Gvuuuuueu9Gduueu9Gluuuueu9Gvuuuuub9Gouuuuuub9Gluuuub9GiuuueuiE8AdilveoveovrrwrrrDDoDrbqqbelve9Weiiviebeoweuecj:Gdkr:PlCo9TW9T9VV95dbH9F9F939H79T9F9J9H229F9Jt9VV7bb8F9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWV9mW4W2be8A9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWVbd8F9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949c919M9MWV9c9V919U9KbiE9TW79O9V9Wt9FW9U9J9V9KW9wWVtW949wWV79P9V9UblY9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWVbv8E9TW79O9V9Wt9FW9U9J9V9KW69U9KW949c919M9MWV9c9V919U9Kbo8A9TW79O9V9Wt9FW9U9J9V9KW69U9KW949wWV79P9V9UbrE9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JWbwa9TW79O9V9Wt9FW9U9J9V9KW69U9KW949tWG91W9U9JW9c9V919U9KbDL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9p9JtbqK9TW79O9V9Wt9FW9U9J9V9KWS9P2tWV9r919HtbkL9TW79O9V9Wt9FW9U9J9V9KWS9P2tWVT949WbxY9TW79O9V9Wt9FW9U9J9V9KWS9P2tWVJ9V29VVbmE9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OWbza9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94J9H9J9OW9ttV9P9WbHa9TW79O9V9Wt9F9V9Wt9P9T9P96W9wWVtW94SWt9J9O9sW9T9H9WbOK9TW79O9V9Wt9F79W9Ht9P9H29t9VVt9sW9T9H9WbAl79IV9RbXDwebcekdKYq:Nf8Adbk;wadhud9:8Jjjjjbc;qw9Rgr8KjjjjbcbhwdnaeTmbabcbyd;i:I:cjbaoaocb9iEgDc:GeV86bbarc;adfcbcjdz:xjjjb8AdnaiTmbarc;adfadalz:wjjjb8Akarc;abfalfcbcbcjdal9RalcFe0Ez:xjjjb8Aarc;abfarc;adfalz:wjjjb8Aar9cb83iUar9cb83i8War9cb83iyar9cb83iaar9cb83iKar9cb83izar9cb83iwar9cb83ibcj;abal9Uc;WFbGcjdalca0Ehqdnaicd6mbavcd9imbaDTmbadcefhkaqci2gxal2hmarc;alfclfhParc;qlfceVhsarc;qofclVhzcbhHincdhOcbhAdnavci6mbar9cb83i;Ooar9cb83i;Goar9cb83i;yoar9cb83i;qoadaHfgoybbhCcbhXincbhwcbhQdninaoalfhLaoybbgKaC7aQVhQawcP0meaLhoaKhCawcefgwaXfai6mbkkcbhCarc;qofhwincwhYcwh8AdnaQaC93gocFeGgEcs0mbclh8AaEci0mbcdcbaEEh8Akdnaocw4cFeGgEcs0mbclhYaEci0mbcdcbaEEhYkaYa8AfhEawydbh3cwhYcwh8Adnaocz4cFeGg5cs0mbclh8Aa5ci0mbcdcba5Eh8AkaEa3fhEdnaocFFFFb0mbclhYaocFFF8F0mbcbcdaocjjjw6EhYkawaEa8AfaYfBdbawclfhwaCcefgCcw9hmbkaLhoaKhCaXczfgXai6mbkcbhocehwazhQinawaoaQydbarc;qofaocdtfydb6EhoaQclfhQawcefgwcw9hmbkaoclthAcihOkcbhEarc;qlfcbcjdz:xjjjb8AarcbBd;ilar9cb83i;aladh8Eaqh8Fakh3inarc;qlfadaEaEcb9h9Ral2falz:wjjjb8Aaia8Faia8F6EhadnaqaiaE9RaEaqfai6EgKcsfc9WGgoaK9nmbarc;qofaKfcbaoaK9Rz:xjjjb8AkadaEal2fhhcbhginagaAVcl4hXarc;alfagcdtfh8JaHh8Kcbh8Lina8LaHfhwdndndndndndndnagPlbedibkaKTmvahawfhoarc;qlfawfRbbhQarc;qofhwaahCinawaoRbbgYaQ9RgQcetaQcKtc8F91786bbawcefhwaoalfhoaYhQaEaCcufgC9hmbxvkkaKTmla8Kc9:Ghoa8LcitcwGh8Aarc;qlfawceVfRbbcwtarc;qlfawc9:GfRbbVhQarc;qofhwaahCinawa3aofRbbcwta8EaofRbbVgYaQ9RgQcetaQcztc8F917cFFiGa8A486bbaoalfhoawcefhwaYhQaEaCcufgC9hmbxlkkasa8Kc98GgQfhoa3aQfhYarc;qlfawc98GgQfRbbhCcwhwinaoRbbawtaCVhCaocefhoawcwfgwca9hmbxdkkaKTmdxekaKTmea8Lcith5ahaQfh8AcbhLina8ARbbhQcwhoaYhwinawRbbaotaQVhQawcefhwaocwfgoca9hmbkarc;qofaLfaQaC7aX93a5486bbaYalfhYa8Aalfh8AaQhCaLcefgLaK9hmbkka8Jydbh8AcbhLarc;qofhoincdhQcbhwinaQaoawfRbbcb9hfhQawcefgwcz9hmbkclhCcbhwinaCaoawfRbbcd0fhCawcefgwcz9hmbkcwhYcbhwinaYaoawfRbbcP0fhYawcefgwcz9hmbkaQaCaQaC6EgwaYawaY6Egwczawcz6Ea8Afh8AaoczfhoaLczfgLaK6mbka8Ja8ABdbka8Kcefh8Ka8Lcefg8Lcl9hmbkagcefggaO9hmbka8Eamfh8Ea8Faxfh8Fa3amfh3aEaxfgEai6mbkcbhocehwaPhQinawaoaQydbarc;alfaocdtfydb6EhoaQclfhQaOawcefgw9hmbkaraHcd4faAcdVaoaocdSE86bbaHclfgHal6mbkkabaefhgabcefhoalcd4g8McbaDEhkadcefh8Narc;abfceVhecbhmdndninaiam9nmearc;qofcbcjdz:xjjjb8Aagao9Rak6mdadamal2gwfhxcbhHa8Nawfhzaocbakz:xjjjbg8Fakfh3aqaiam9Ramaqfai6Egscsfgocl4cifcd4hOaoc9WGg8JThPindndndndndndndndndndnaDTmbaraHcd4fRbbgQciGPlbedlbkasTmdaxaHfhoarc;abfaHfRbbhQarc;qofhwashCinawaoRbbgYaQ9RgQcetaQcKtc8F91786bbawcefhwaoalfhoaYhQaCcufgCmbxikkasTmiaHcitcwGh8Aarc;abfaHceVfRbbcwtarc;abfaHc9:GgofRbbVhQaxaofhoarc;qofhwashCinawao8VbbgYaQ9RgQcetaQcztc8F917cFFiGa8A486bbawcefhwaoalfhoaYhQaCcufgCmbxikkaeaHc98Gg8Afhoaza8AfhYarc;abfa8AfRbbhCcwhwinaoRbbawtaCVhCaocefhoawcwfgwca9hmbkasTmdaQcl4hKaHcitcKGhEaxa8Afh8AcbhLina8ARbbhQcwhoaYhwinawRbbaotaQVhQawcefhwaocwfgoca9hmbkarc;qofaLfaQaC7aK93aE486bbaYalfhYa8Aalfh8AaQhCaLcefgLas9hmbkkaDmbcbhoxlka8JTmbcbhodninarc;qofaofgwcwf8Pibaw8Pib:e9qTmeaoczfgoa8J9pmdxbkkdnavmbcehoxikcbh8AaOhLaOhKinarc;qofa8Afgocwf8Pibhyao8Pibh8PcdhQcbhwinaQaoawfRbbcb9hfhQawcefgwcz9hmbkclhCcbhwinaCaoawfRbbcd0fhCawcefgwcz9hmbkcwhYcbhwinaYaoawfRbbcP0fhYawcefgwcz9hmbkaQaCaQaC6EgoaYaoaY6Egoczaocz6EaKfhKaocucbaya8P:e9cb9sEgwaoaw6EaLfhLa8Aczfg8Aa8J9pmdxbkka8FaHcd4fgoaoRbbcdaHcetcoGtV86bbxikdnaLas6mbaKas6mba8FaHcd4fgoaoRbbciaHcetcoGtV86bbaga39Ras6mra3arc;qofasz:wjjjbasfh3xikaLaK9phoka8FaHcd4fgwawRbbaoaHcetcoGtV86bbkaga39RaO6mla3cbaOz:xjjjbgaaOfhKdndna8JmbaPhoxekdnagaK9RcK9pmbaPhoxekaocdtc:q:G:cjbfcj:G:cjbaDEg3ydxghcetc;:FFFeGhAcuhEcuahtcu7cFeGh8Ecbh8Karc;qofhQinarc;qofa8KfhXczh8AdndndnahPDbeeeeeeedekcucbaXcwf8PibaX8Pib:e9cb9sEh8AxekcbhoaAh8Aina8Aa8EaQaofRbb9nfh8Aaocefgocz9hmbkkcih5cbhYinczhwdndndna3aYcdtfydbgLPDbeeeeeeedekcucbaXcwf8PibaX8Pib:e9cb9sEhwxekaLcetc;:FFFeGhwcuaLtcu7cFeGhCcbhoinawaCaQaofRbb9nfhwaocefgocz9hmbkkdndnawa8A6mbaLaE9hmeawa8A9hmea3a5cdtfydbcwSmekaYh5awh8AkaYcefgYci9hmbkaaa8Kco4fgoaoRbba5a8Kci4coGtV86bbdndndna3a5cdtfydbgEPDdbbbbbbbebkdncwaE9Tg5TmbcuaEtcu7hwdndnaEceSmbcbh8LaQhXinaXhoa5hYcbhCinaoRbbg8AawcFeGgLa8AaL6EaCaEtVhCaocefhoaYcufgYmbkaKaC86bbaXa5fhXaKcefhKa8La5fg8Lcz6mbxdkkcbh8LaQhXinaXhoa5hYcbhCinaoRbbg8AawcFeGgLa8AaL6EaCcetVhCaocefhoaYcufgYmbkaKaC:T9cFe:d9c:c:qj:bw9:9c:q;c1:I1e:d9c:b:c:e1z9:9ca188bbaXa5fhXaKcefhKa8La5fg8Lcz6mbkkcbhoinaKaQaofRbbgC86bbaKaCawcFeG9pfhKaocefgocz9hmbxikkdnaEceSmbinaKcb86bbaKcefhKxbkkinaKcb86bbaKcefhKxbkkaKaX8Pbw83bwaKaX8Pbb83bbaKczfhKka8Kczfg8Ka8J9pgomeaQczfhQagaK9RcK9pmbkkaoTmlaKh3aKTmlkaHcefgHal9hmbkarc;abfaxascufal2falz:wjjjb8Aasamfhma3hoa3mbkcbhwxdkdnagao9RakalfgwcKcaaDEgQawaQ0EgC9pmbcbhwxdkdnawaQ9pmbaocbaCaw9Rgwz:xjjjbawfhokaoarc;adfalz:wjjjbalfhodnaDTmbaoara8Mz:wjjjba8Mfhokaoab9Rhwxekcbhwkarc;qwf8Kjjjjbawk5babaeadaialcdcbyd;i:I:cjbz:bjjjbk9reduaecd4gdaefgicaaica0Ecj;abae9Uc;WFbGcjdaeca0Egicl4cifcd4aifae2adfabaifcufai9U2fcefkmbcbabBd;i:I:cjbk;HPeLu8Jjjjjbc;ae9Rgl8Kjjjjbcbhvdnaeaici9UgocHf6mbabcbyd;m:I:cjbgrc;GeV86bbalc;abfcFecjez:xjjjb8Aal9cu83iUal9cu83i8Wal9cu83iyal9cu83iaal9cu83iKal9cu83izal9cu83iwal9cu83ibabaefc9WfhwabcefgDaofhednaiTmbcmcsarcb9kgqEhkcbhxcbhmcbhPcbhscbhzindnaeaw9nmbcbhvxikazcufhvadaPcdtfgHydbhOaHcwfydbhAaHclfydbhCcbhXdndndninalc;abfavcsGcitfgoydlhQdndndnaoydbgoaO9hmbaQaCSmekdnaoaC9hmbaQaA9hmbaXcefhXxekaoaA9hmeaQaO9hmeaXcdfhXkaXc870mdascufhvaHaXcdtgAcxGgoyd:4:G:cjbcdtfydbhQaHaoyd:0:G:cjbcdtfydbhCaHaoyd:W:G:cjbcdtfydbhOcbhodnindnalavcsGcdtfydbaQ9hmbaohXxdkcuhXavcufhvaocefgocz9hmbkkaxaQaxSgvaXce9iaXak9oVgoGfhxdndndncbcsavEaXaoEgvcs9hmbarce9imbaQaQamaQcefamSgvEgmcefSmecmcsavEhvkaDavaAc;WeGV86bbavcs9hmeaQam9Rgvcetavc8F917hvinaecbcjeavcje6EavcFbGV86bbaecefheavcr4gvmbkaQhmxvkcPhvaDaAcPV86bbaQhmkavTmiavak9omicdhocehXazhAxlkavcufhvaXclfgXc;ab9hmbkkdnaHcecdcbaAaxSEaCaxSEcdtgvyd:W:G:cjbcdtfydbgOTaHavyd:0:G:cjbcdtfydbgCceSGaHavyd:4:G:cjbcdtfydbgQcdSGaxcb9hGaqGgLce9hmbal9cu83iUal9cu83i8Wal9cu83iyal9cu83iaal9cu83iKal9cu83izal9cu83iwal9cu83ibcbhxkcbhXascufgvhodnindnalaocsGcdtfydbaC9hmbaXhAxdkcuhAaocufhoaXcefgXcz9hmbkkcbhodnindnalavcsGcdtfydbaQ9hmbaohXxdkcuhXavcufhvaocefgocz9hmbkkaxaOaxSgKfhHdndnaAcm0mbaAcefhAxekcbcsaCaHSgvEhAaHavfhHkdndnaXcm0mbaXcefhXxekcbcsaQaHSgvEhXaHavfhHkc9:cuaKEhYcbhvaXaAcltVg8AcFeGhodndndninavc;q:G:cjbfRbbaoSmeavcefgvcz9hmbxdkkaLaOax9havcm0VVmbaDavc;WeV86bbxekaDaY86bbaea8A86bbaecefhekdnaKmbaOam9Rgvcetavc8F917hvinaecbcjeavcje6EavcFbGV86bbaecefheavcr4gvmbkaOhmkdnaAcs9hmbaCam9Rgvcetavc8F917hvinaecbcjeavcje6EavcFbGV86bbaecefheavcr4gvmbkaChmkdnaXcs9hmbaQam9Rgvcetavc8F917hvinaecbcjeavcje6EavcFbGV86bbaecefheavcr4gvmbkaQhmkalascdtfaOBdbascefcsGhvdndnaAPzbeeeeeeeeeeeeeebekalavcdtfaCBdbascdfcsGhvkdndnaXPzbeeeeeeeeeeeeeebekalavcdtfaQBdbavcefcsGhvkcihoalc;abfazcitfgXaOBdlaXaCBdbazcefcsGhAcdhXavhsaHhxxekcdhoalascdtfaQBdbcehXascefcsGhsazhAkalc;abfaAcitfgvaCBdlavaQBdbalc;abfazaXfcsGcitfgvaQBdlavaOBdbaDcefhDazaofcsGhzaPcifgPai6mbkkdnaeaw9nmbcbhvxekcbhvinaeavfavc;q:G:cjbfRbb86bbavcefgvcz9hmbkaeab9Ravfhvkalc;aef8KjjjjbavkZeeucbhddninadcefgdc8F0meaeceadt0mbkkadcrfcFeGcr9Uci2cdfabci9U2cHfkmbcbabBd;m:I:cjbk:zderu8Jjjjjbcz9Rhlcbhvdnaeaicvf6mbabcbRb;m:I:cjbc;qeV86bbal9cb83iwabcefhvabaefc98fhodnaiTmbcbhecbhrcbhwindnavao6mbcbskadawcdtfydbgDalcwfaraDae9Rgeaec8F91ge7ae9Rc507grcdtfgqydb9Rgec8E91c9:Gaecdt7arVheinavcbcjeaecje6EaecFbGV86bbavcefhvaecr4gembkaqaDBdbaDheawcefgwai9hmbkkdnavao9nmbcbskavcbBbbavab9RclfhvkavkBeeucbhddninadcefgdc8F0meaeceadt0mbkkabadcwfcFeGcr9U2cvfk:dvli99dui99ludnaeTmbcuadcetcuftcu7:Zhvdndncuaicuftcu7:ZgoJbbbZMgr:lJbbb9p9DTmbar:Ohwxekcjjjj94hwkcbhicbhDinalclfIdbgrJbbbbJbbjZalIdbgq:lar:lMalcwfIdbgk:lMgr:varJbbbb9BEgrNhxaqarNhralcxfIdbhqdndnakJbbbb9GTmbaxhkxekJbbjZar:l:tgkak:maxJbbbb9GEhkJbbjZax:l:tgxax:marJbbbb9GEhrkdndnaqJbbj:;aqJbbj:;9GEgxJbbjZaxJbbjZ9FEavNJbbbZJbbb:;aqJbbbb9GEMgq:lJbbb9p9DTmbaq:Ohmxekcjjjj94hmkdndnakJbbj:;akJbbj:;9GEgqJbbjZaqJbbjZ9FEaoNJbbbZJbbb:;akJbbbb9GEMgq:lJbbb9p9DTmbaq:OhPxekcjjjj94hPkdndnarJbbj:;arJbbj:;9GEgqJbbjZaqJbbjZ9FEaoNJbbbZJbbb:;arJbbbb9GEMgr:lJbbb9p9DTmbar:Ohsxekcjjjj94hskdndnadcl9hmbabaDfgzas86bbazcifam86bbazcdfaw86bbazcefaP86bbxekabaifgzas87ebazcofam87ebazclfaw87ebazcdfaP87ebkaicwfhiaDclfhDalczfhlaecufgembkkk;hlld99eud99eudnaeTmbdndncuaicuftcu7:ZgvJbbbZMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikaic;8FiGhrinabcofcicdalclfIdb:lalIdb:l9EgialcwfIdb:lalaicdtfIdb:l9EEgialcxfIdb:lalaicdtfIdb:l9EEgiarV87ebdndnJbbj:;JbbjZalaicdtfIdbJbbbb9DEgoalaicd7cdtfIdbJ;Zl:1ZNNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabcdfaq87ebdndnalaicefciGcdtfIdbJ;Zl:1ZNaoNgwJbbj:;awJbbj:;9GEgDJbbjZaDJbbjZ9FEavNJbbbZJbbb:;awJbbbb9GEMgw:lJbbb9p9DTmbaw:Ohqxekcjjjj94hqkabaq87ebdndnaoalaicufciGcdtfIdbJ;Zl:1ZNNgoJbbj:;aoJbbj:;9GEgwJbbjZawJbbjZ9FEavNJbbbZJbbb:;aoJbbbb9GEMgo:lJbbb9p9DTmbao:Ohixekcjjjj94hikabclfai87ebabcwfhbalczfhlaecufgembkkk;uvdDue998Jjjjjbcjd9Rgo8Kjjjjbdndndnadcd4grTmbc:CucbavEhwaohdarhDinadawBdbadclfhdaDcufgDmbkavcd9hmbaeTmbarcdthqcbhkalhxinaohdaxhDarhwinadadydbgmaDydbcL4cFeGc:cufgPamaP9kEBdbaDclfhDadclfhdawcufgwmbkaxaqfhxakcefgkae9hmbxdkkaeTmekarcdthxavce9hhqcbhkindndndnaqmbarTmdc:CuhwalhdarhDinawadydbcL4cFeGc:cufgmawam9kEhwadclfhdaDcufgDmbxdkkdndndndnavPleddbdkarTmlaohdalhDarhwinadcbaDydbcL4cFeGgmc:cufgPaPam0EBdbadclfhdaDclfhDawcufgwmbxikkarTmicbhdarhDindnaladfIdbgsJbbbb9Bmbaoadfas:8cL4cFeGgwc8Aawc8A0Ec:cufBdbkadclfhdaDcufgDmbxdkkarTmdkc:CuhwkcbhdarhminawhDdnavceSmbaoadfydbhDkdndnaladfIdbgscjjj;8iaDai9RcefgPcLt9R::NJbbbZJbbb:;asJbbbb9GEMgs:lJbbb9p9DTmbas:OhDxekcjjjj94hDkabadfaDcFFFiaDcFFFi9iEcFFFrGaPcKtVBdbadclfhdamcufgmmbkkabaxfhbalaxfhlakcefgkae9hmbkkaocjdf8Kjjjjbk:Olveue99iue99iudnaeTmbceaicufthvcuaitcu7:Zhocbhradcl9hhwcbhDindndnalcwfIdbgqJbbbbaqJbbbb9GEgqJbbjZaqJbbjZ9FEaoNJbbbZMgq:lJbbb9p9DTmbaq:Ohixekcjjjj94hikdndnalIdbgqJbbbbaqJbbbb9GEgqJbbjZaqJbbjZ9FEaoNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkadai9Rcd9TgkaifhidndnalclfIdbgqJbbbbaqJbbbb9GEgqJbbjZaqJbbjZ9FEaoNJbbbZMgq:lJbbb9p9DTmbaq:Ohdxekcjjjj94hdkadai9Rcd9ThddndnalcxfIdbgqJbbbbaqJbbbb9GEgqJbbjZaqJbbjZ9FEaoNJbbbZMgq:lJbbb9p9DTmbaq:Ohxxekcjjjj94hxkadaifhiaxce91avVhxdndnawmbabaDfgmai86bbamcifax86bbamcdfad86bbamcefak86bbxekabarfgmai87ebamcofax87ebamclfad87ebamcdfak87ebkarcwfhraDclfhDalczfhlaecufgembkkk;mqdQui998Jjjjjbc:qd9Rgv8Kjjjjbavc:Sefcbc;Kbz:xjjjb8AdnadTmbaiTmbdndnabaeSmbaehoxekavcuadcdtgradcFFFFi0Ecbyd;q:I:cjbHjjjjbbgoBd:SeavceBd:mdaoaearz:wjjjb8AkavcbBd:Oeav9cb83i:Geavc:Gefaoadaiavc:Sefz:pjjjbavyd:Gehwadci9UgDcbyd;q:I:cjbHjjjjbbheavc:Sefavyd:mdgqcdtfaeBdbavaqcefgrBd:mdaecbaDz:xjjjbhkavc:SefarcdtfcuaicdtaicFFFFi0Ecbyd;q:I:cjbHjjjjbbgxBdbavaqcdfgmBd:mdalc;ebfhPawheaxhrinaralIdbaPaeydbgscwascw6EcdtfIdbMUdbaeclfhearclfhraicufgimbkavc:SefamcdtfcuaDcdtadcFFFF970Ecbyd;q:I:cjbHjjjjbbgmBdbdnadci6mbaoheamhraDhiinaraxaeydbcdtfIdbaxaeclfydbcdtfIdbMaxaecwfydbcdtfIdbMUdbaecxfhearclfhraicufgimbkkaqcifhzalc;ebfhHavc;qbfhOavheavyd:KehAavyd:OehCcbhscbhrcbhXcehQinaehLaoarcx2fgKydbhPaKclfydbhdabaXcx2fgecwfaKcwfydbgYBdbaeclfadBdbaeaPBdbakarfce86bbaOaYBdwaOadBdlaOaPBdbamarcdtfcbBdbcih8AdnasTmbaLhiinaOa8AcdtfaiydbgeBdba8AaeaY9haeaP9haead9hGGfh8AaiclfhiascufgsmbkkaXcefhXcbhsinaCaAaKascdtfydbcdtgifydbcdtfgYheawaifgdydbgPhidnaPTmbdninaeydbarSmeaeclfheaicufgiTmdxbkkaeaYaPcdtfc98fydbBdbadadydbcufBdbkascefgsci9hmbkdndndna8ATmbcuhrJbbbbhEcbhdavyd:KehYavyd:OehKindnawaOadcdtfydbcdtgsfydbgeTmbaxasfgiIdbh3aialcuadadcs0EcdtfclfIdbaHaecwaecw6EcdtfIdbMg5Udba5a3:th5aecdthiaKaYasfydbcdtfheinamaeydbgscdtfgPa5aPIdbMg3Udba3aEaEa39DgPEhEasaraPEhraeclfheaic98fgimbkkadcefgda8A9hmbkarcu9hmekaQaD9pmeindnakaQfRbbmbaQhrxdkaDaQcefgQ9hmbxdkka8Acza8Acz6EhsaOheaLhOarcu9hmekkazTmbaqcdtavc:Seffcwfheinaeydbcbyd;u:I:cjbH:bjjjbbaec98fheazcufgzmbkkavc:qdf8Kjjjjbk:0leoucuaicdtgvaicFFFFi0Egocbyd;q:I:cjbHjjjjbbhralalyd9GgwcdtfarBdbalawcefBd9GabarBdbaocbyd;q:I:cjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdlcuadcdtadcFFFFi0Ecbyd;q:I:cjbHjjjjbbhralalyd9GgocdtfarBdbalaocefBd9GabarBdwabydbcbavz:xjjjb8AabydbhraehladhvinaralydbcdtfgoaoydbcefBdbalclfhlavcufgvmbkcbhvabydlglhoarhwaihDinaoavBdbaoclfhoawydbavfhvawclfhwaDcufgDmbkadci9Uhqdnadcd9nmbabydwhocbhvinaecwfydbhwaeclfydbhDalaeydbcdtfgbabydbgbcefBdbaoabcdtfavBdbalaDcdtfgDaDydbgDcefBdbaoaDcdtfavBdbalawcdtfgwawydbgwcefBdbaoawcdtfavBdbaecxfheaqavcefgv9hmbkkinalalydbarydb9RBdbarclfhralclfhlaicufgimbkkQbabaeadaic;G:G:cjbz:ojjjbkQbabaeadaic;i:H:cjbz:ojjjbk9DeeuabcFeaicdtz:xjjjbhlcbhbdnadTmbindnalaeydbcdtfgiydbcu9hmbaiabBdbabcefhbkaeclfheadcufgdmbkkabk:3vioud9:du8Jjjjjbc;Wa9Rgl8Kjjjjbcbhvalcxfcbc;Kbz:xjjjb8AalcuadcitgoadcFFFFe0Ecbyd;q:I:cjbHjjjjbbgrBdxalceBd2araeadaicezNjjjbalcuaoadcjjjjoGEcbyd;q:I:cjbHjjjjbbgwBdzadcdthednadTmbabhiinaiavBdbaiclfhiadavcefgv9hmbkkawaefhDalabBdwalawBdl9cbhqindnadTmbaq9cq9:hkarhvaDhiadheinaiav8Pibak1:NcFrG87ebavcwfhvaicdfhiaecufgembkkalclfaq:NceGcdtfydbhxalclfaq9ce98gq:NceGcdtfydbhmalc;Wbfcbcjaz:xjjjb8AaDhvadhidnadTmbinalc;Wbfav8VebcdtfgeaeydbcefBdbavcdfhvaicufgimbkkcbhvcbhiinalc;WbfavfgeydbhoaeaiBdbaoaifhiavclfgvcja9hmbkadhvdndnadTmbinalc;WbfaDamydbgicetf8VebcdtfgeaeydbgecefBdbaxaecdtfaiBdbamclfhmavcufgvmbkaq9cv9smdcbhvinabawydbcdtfavBdbawclfhwadavcefgv9hmbxdkkaq9cv9smekkcwhvcbhiinalcxfavfc98fydbcbyd;u:I:cjbH:bjjjbbaiceGheclhvcehiaeTmbkalc;Waf8Kjjjjbk:Awliuo99iud9:cbhv8Jjjjjbca9Rgocbyd:4:I:cjbBdKaocb8Pd:W:I:cjb83izaocbyd;e:I:cjbBdwaocb8Pd:8:I:cjb83ibaicd4hrdndnadmbJFFuFhwJFFuuhDJFFuuhqJFFuFhkJFFuuhxJFFuFhmxekarcdthPaehsincbhiinaoczfaifgzasaifIdbgwazIdbgDaDaw9EEUdbaoaifgzawazIdbgDaDaw9DEUdbaiclfgicx9hmbkasaPfhsavcefgvad9hmbkaoIdKhDaoIdwhwaoIdChqaoIdlhkaoIdzhxaoIdbhmkdnadTmbJbbbbJbFu9hJbbbbamax:tgmamJbbbb9DEgmakaq:tgkakam9DEgkawaD:tgwawak9DEgw:vawJbbbb9BEhwdnalmbarcdthoindndnaeclfIdbaq:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikai:S9cC:ghHdndnaeIdbax:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikaHai:S:ehHdndnaecwfIdbaD:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabaHai:T9cy:g:e83ibaeaofheabcwfhbadcufgdmbxdkkarcdthoindndnaeIdbax:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikai:SgH9ca:gaH9cz:g9cjjj;4s:d:eaH9cFe:d:e9cF:bj;4:pj;ar:d9c:bd9:9c:p;G:d;4j:E;ar:d9cH9:9c;d;H:W:y:m:g;d;Hb:d9cv9:9c;j:KM;j:KM;j:Kd:dhOdndnaeclfIdbaq:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikai:SgH9ca:gaH9cz:g9cjjj;4s:d:eaH9cFe:d:e9cF:bj;4:pj;ar:d9c:bd9:9c:p;G:d;4j:E;ar:d9cH9:9c;d;H:W:y:m:g;d;Hb:d9cq9:9cM;j:KM;j:KM;jl:daO:ehOdndnaecwfIdbaD:tawNJbbbZMgk:lJbbb9p9DTmbak:Ohixekcjjjj94hikabaOai:SgH9ca:gaH9cz:g9cjjj;4s:d:eaH9cFe:d:e9cF:bj;4:pj;ar:d9c:bd9:9c:p;G:d;4j:E;ar:d9cH9:9c;d;H:W:y:m:g;d;Hb:d9cC9:9c:KM;j:KM;j:KMD:d:e83ibaeaofheabcwfhbadcufgdmbkkk9teiucbcbyd;y:I:cjbgeabcifc98GfgbBd;y:I:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaik;LeeeudndnaeabVciGTmbabhixekdndnadcz9pmbabhixekabhiinaiaeydbBdbaiclfaeclfydbBdbaicwfaecwfydbBdbaicxfaecxfydbBdbaeczfheaiczfhiadc9Wfgdcs0mbkkadcl6mbinaiaeydbBdbaeclfheaiclfhiadc98fgdci0mbkkdnadTmbinaiaeRbb86bbaicefhiaecefheadcufgdmbkkabk;aeedudndnabciGTmbabhixekaecFeGc:b:c:ew2hldndnadcz9pmbabhixekabhiinaialBdbaicxfalBdbaicwfalBdbaiclfalBdbaiczfhiadc9Wfgdcs0mbkkadcl6mbinaialBdbaiclfhiadc98fgdci0mbkkdnadTmbinaiae86bbaicefhiadcufgdmbkkabk9teiucbcbyd;y:I:cjbgeabcrfc94GfgbBd;y:I:cjbdndnabZbcztgd9nmbcuhiabad9RcFFifcz4nbcuSmekaehikaikTeeucbabcbyd;y:I:cjbge9Rcifc98GaefgbBd;y:I:cjbdnabZbcztge9nmbabae9RcFFifcz4nb8Akkk;Sddbcj:Gdk;idbbbbdbbblbbbwbbbbbbbebbbdbbblbbbwbbbbbbbbbbbbbbbbbbbebbbdbbbbbbbebbbbbbbbbbbbbbbb4:h9w9N94:P:gW:j9O:ye9Pbbbbbb:l29hZ;69:9kZ;N;76Z;rg97Z;z;o9xZ8J;B85Z;:;u9yZ;b;k9HZ:2;Z9DZ9e:l9mZ59A8KZ:r;T3Z:A:zYZ79OHZ;j4::8::Y:D9V8:bbbb9s:49:Z8R:hBZ9M9M;M8:L;z;o8:;8:PG89q;x:J878R:hQ8::M:B;e87bbbbbbjZbbjZbbjZ:E;V;N8::Y:DsZ9i;H;68:xd;R8:;h0838:;W:NoZbbbb:WV9O8:uf888:9i;H;68:9c9G;L89;n;m9m89;D8Ko8:bbbbf:8tZ9m836ZS:2AZL;zPZZ818EZ9e:lxZ;U98F8:819E;68:FFuuFFuuFFuuFFuFFFuFFFuFbc;i:IdkCebbbebbbebbbdbbb9G:rbb";
    var wasmpack = new Uint8Array([
      32,
      0,
      65,
      2,
      1,
      106,
      34,
      33,
      3,
      128,
      11,
      4,
      13,
      64,
      6,
      253,
      10,
      7,
      15,
      116,
      127,
      5,
      8,
      12,
      40,
      16,
      19,
      54,
      20,
      9,
      27,
      255,
      113,
      17,
      42,
      67,
      24,
      23,
      146,
      148,
      18,
      14,
      22,
      45,
      70,
      69,
      56,
      114,
      101,
      21,
      25,
      63,
      75,
      136,
      108,
      28,
      118,
      29,
      73,
      115
    ]);
    if (typeof WebAssembly !== "object") {
      return {
        supported: false
      };
    }
    var instance;
    var ready2 = WebAssembly.instantiate(unpack(wasm), {}).then(function(result) {
      instance = result.instance;
      instance.exports.__wasm_call_ctors();
      instance.exports.meshopt_encodeVertexVersion(1);
      instance.exports.meshopt_encodeIndexVersion(1);
    });
    function unpack(data) {
      var result = new Uint8Array(data.length);
      for (var i = 0; i < data.length; ++i) {
        var ch = data.charCodeAt(i);
        result[i] = ch > 96 ? ch - 97 : ch > 64 ? ch - 39 : ch + 4;
      }
      var write = 0;
      for (var i = 0; i < data.length; ++i) {
        result[write++] = result[i] < 60 ? wasmpack[result[i]] : (result[i] - 60) * 64 + result[++i];
      }
      return result.buffer.slice(0, write);
    }
    function assert(cond) {
      if (!cond) {
        throw new Error("Assertion failed");
      }
    }
    function bytes(view) {
      return new Uint8Array(view.buffer, view.byteOffset, view.byteLength);
    }
    function reorder(fun, indices, vertices, optf) {
      var sbrk = instance.exports.sbrk;
      var ip = sbrk(indices.length * 4);
      var rp = sbrk(vertices * 4);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      var indices8 = bytes(indices);
      heap.set(indices8, ip);
      if (optf) {
        optf(ip, ip, indices.length, vertices);
      }
      var unique = fun(rp, ip, indices.length, vertices);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var remap = new Uint32Array(vertices);
      new Uint8Array(remap.buffer).set(heap.subarray(rp, rp + vertices * 4));
      indices8.set(heap.subarray(ip, ip + indices.length * 4));
      sbrk(ip - sbrk(0));
      for (var i = 0; i < indices.length; ++i) indices[i] = remap[indices[i]];
      return [remap, unique];
    }
    function spatialsort(fun, positions, count, stride) {
      var sbrk = instance.exports.sbrk;
      var ip = sbrk(count * 4);
      var sp = sbrk(count * stride);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(positions), sp);
      fun(ip, sp, count, stride);
      heap = new Uint8Array(instance.exports.memory.buffer);
      var remap = new Uint32Array(count);
      new Uint8Array(remap.buffer).set(heap.subarray(ip, ip + count * 4));
      sbrk(ip - sbrk(0));
      return remap;
    }
    function encode(fun, bound, source, count, size, level, version) {
      var sbrk = instance.exports.sbrk;
      var tp = sbrk(bound);
      var sp = sbrk(count * size);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(source), sp);
      var res = fun(tp, bound, sp, count, size, level, version);
      var target = new Uint8Array(res);
      target.set(heap.subarray(tp, tp + res));
      sbrk(tp - sbrk(0));
      return target;
    }
    function maxindex(source) {
      var result = 0;
      for (var i = 0; i < source.length; ++i) {
        var index = source[i];
        result = result < index ? index : result;
      }
      return result;
    }
    function index32(source, size) {
      assert(size == 2 || size == 4);
      if (size == 4) {
        return new Uint32Array(source.buffer, source.byteOffset, source.byteLength / 4);
      } else {
        var view = new Uint16Array(source.buffer, source.byteOffset, source.byteLength / 2);
        return new Uint32Array(view);
      }
    }
    function filter(fun, source, count, stride, bits, insize, mode) {
      var sbrk = instance.exports.sbrk;
      var tp = sbrk(count * stride);
      var sp = sbrk(count * insize);
      var heap = new Uint8Array(instance.exports.memory.buffer);
      heap.set(bytes(source), sp);
      fun(tp, count, stride, bits, sp, mode);
      var target = new Uint8Array(count * stride);
      target.set(heap.subarray(tp, tp + count * stride));
      sbrk(tp - sbrk(0));
      return target;
    }
    return {
      ready: ready2,
      supported: true,
      reorderMesh: function(indices, triangles, optsize) {
        assert(indices instanceof Uint32Array || indices instanceof Int32Array);
        assert(!triangles || indices.length % 3 == 0);
        var optf = triangles ? optsize ? instance.exports.meshopt_optimizeVertexCacheStrip : instance.exports.meshopt_optimizeVertexCache : void 0;
        return reorder(instance.exports.meshopt_optimizeVertexFetchRemap, indices, maxindex(indices) + 1, optf);
      },
      reorderPoints: function(positions, positions_stride) {
        assert(positions instanceof Float32Array);
        assert(positions.length % positions_stride == 0);
        assert(positions_stride >= 3);
        return spatialsort(instance.exports.meshopt_spatialSortRemap, positions, positions.length / positions_stride, positions_stride * 4);
      },
      encodeVertexBuffer: function(source, count, size) {
        assert(size > 0 && size <= 256);
        assert(size % 4 == 0);
        var bound = instance.exports.meshopt_encodeVertexBufferBound(count, size);
        return encode(instance.exports.meshopt_encodeVertexBuffer, bound, source, count, size);
      },
      encodeVertexBufferLevel: function(source, count, size, level, version) {
        assert(size > 0 && size <= 256);
        assert(size % 4 == 0);
        assert(level >= 0 && level <= 3);
        assert(version === void 0 || version == 0 || version == 1);
        var bound = instance.exports.meshopt_encodeVertexBufferBound(count, size);
        return encode(instance.exports.meshopt_encodeVertexBufferLevel, bound, source, count, size, level, version === void 0 ? -1 : version);
      },
      encodeIndexBuffer: function(source, count, size) {
        assert(size == 2 || size == 4);
        assert(count % 3 == 0);
        var indices = index32(source, size);
        var bound = instance.exports.meshopt_encodeIndexBufferBound(count, maxindex(indices) + 1);
        return encode(instance.exports.meshopt_encodeIndexBuffer, bound, indices, count, 4);
      },
      encodeIndexSequence: function(source, count, size) {
        assert(size == 2 || size == 4);
        var indices = index32(source, size);
        var bound = instance.exports.meshopt_encodeIndexSequenceBound(count, maxindex(indices) + 1);
        return encode(instance.exports.meshopt_encodeIndexSequence, bound, indices, count, 4);
      },
      encodeGltfBuffer: function(source, count, size, mode, version) {
        var table = {
          ATTRIBUTES: this.encodeVertexBufferLevel,
          TRIANGLES: this.encodeIndexBuffer,
          INDICES: this.encodeIndexSequence
        };
        assert(table[mode]);
        return table[mode](
          source,
          count,
          size,
          /* level= */
          2,
          version === void 0 ? 0 : version
        );
      },
      encodeFilterOct: function(source, count, stride, bits) {
        assert(stride == 4 || stride == 8);
        assert(bits >= 2 && bits <= 16);
        return filter(instance.exports.meshopt_encodeFilterOct, source, count, stride, bits, 16);
      },
      encodeFilterQuat: function(source, count, stride, bits) {
        assert(stride == 8);
        assert(bits >= 4 && bits <= 16);
        return filter(instance.exports.meshopt_encodeFilterQuat, source, count, stride, bits, 16);
      },
      encodeFilterExp: function(source, count, stride, bits, mode) {
        assert(stride > 0 && stride % 4 == 0);
        assert(bits >= 1 && bits <= 24);
        var table = {
          Separate: 0,
          SharedVector: 1,
          SharedComponent: 2,
          Clamped: 3
        };
        assert(!mode || mode in table);
        return filter(instance.exports.meshopt_encodeFilterExp, source, count, stride, bits, stride, mode ? table[mode] : 1);
      },
      encodeFilterColor: function(source, count, stride, bits) {
        assert(stride == 4 || stride == 8);
        assert(bits >= 2 && bits <= 16);
        return filter(instance.exports.meshopt_encodeFilterColor, source, count, stride, bits, 16);
      }
    };
  })();

  // src/reduce/pack.mjs
  async function packer(o = {}) {
    await MeshoptEncoder.ready;
    const u8 = (d) => new Uint8Array(d.buffer, d.byteOffset, d.byteLength), attr = (d, count, stride, filter, accessor, vertex = true) => ({ data: MeshoptEncoder.encodeGltfBuffer(d, count, stride, "ATTRIBUTES"), count, stride, mode: "ATTRIBUTES", filter, accessor, vertex });
    return (kind, d, a) => {
      const n = a.count, m = d.length / n;
      if (n < 24) return null;
      if (kind === "index") {
        const s = d.BYTES_PER_ELEMENT;
        if (s < 2 || d.length % 3) return null;
        return { data: MeshoptEncoder.encodeGltfBuffer(u8(d), n, s, "TRIANGLES"), count: n, stride: s, mode: "TRIANGLES" };
      }
      if (kind === "POSITION" && d instanceof Float32Array) return attr(MeshoptEncoder.encodeFilterExp(d, n, 12, o.pos || 16, "SharedComponent"), n, 12, "EXPONENTIAL");
      if (kind === "NORMAL" && d instanceof Float32Array) {
        const q = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) {
          const l = Math.hypot(d[i * 3], d[i * 3 + 1], d[i * 3 + 2]) || 1;
          for (let k = 0; k < 3; k++) q[i * 4 + k] = d[i * 3 + k] / l;
        }
        return attr(MeshoptEncoder.encodeFilterOct(q, n, 4, 8), n, 4, "OCTAHEDRAL", { componentType: 5120, normalized: true });
      }
      if (/^TEXCOORD/.test(kind) && d instanceof Float32Array) return attr(MeshoptEncoder.encodeFilterExp(d, n, 8, 15, "SharedComponent"), n, 8, "EXPONENTIAL");
      if (kind.startsWith("key ") && d instanceof Float32Array && !kind.endsWith("cubic")) {
        if (m === 4) return attr(MeshoptEncoder.encodeFilterQuat(d, n, 8, 14), n, 8, "QUATERNION", { componentType: 5122, normalized: true }, false);
        if (m === 3) return attr(MeshoptEncoder.encodeFilterExp(d, n, 12, 16, "SharedVector"), n, 12, "EXPONENTIAL", void 0, false);
        return null;
      }
      if (kind === "time" || kind === "bind") {
        const s = m * 4;
        return attr(u8(d), n, s, void 0, void 0, false);
      }
      if (kind.startsWith("target")) return null;
      const w = m * d.BYTES_PER_ELEMENT, W = w + (-w & 3);
      let b = u8(d);
      if (W !== w) {
        const q = new Uint8Array(W * n);
        for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) q[i * W + j] = b[i * w + j];
        b = q;
      }
      return W > 256 ? null : attr(b, n, W);
    };
  }

  // src/reduce/slim.mjs
  var fmt = (n) => Math.round(n).toLocaleString("en");
  var facts = (g) => {
    let t = 0;
    const lod = new Set((g.J.meshes || []).flatMap((m) => ((m.extras || {}).lod || []).map((l) => l.mesh)));
    (g.J.meshes || []).forEach((m, i) => {
      if (!lod.has(i)) {
        for (const p of m.primitives) if ((p.mode ?? 4) === 4) t += Math.floor(g.J.accessors[p.indices ?? p.attributes.POSITION].count / 3);
      }
    });
    return t;
  };
  async function slim(bytes, opt = {}, env = {}) {
    const T0 = Date.now(), say = env.say || (() => {
    }), sec = () => ((Date.now() - T0) / 1e3).toFixed(1) + " s";
    await ready;
    const g = await Glb.open(bytes, env), J = g.J;
    untransform(g);
    const level = opt.level ?? "close", tolK = typeof level === "number" ? level : LEVELS[level];
    if (!tolK) throw new Error("unknown level " + level);
    const target = +opt.target || 0, notes = [], P = [], seen = /* @__PURE__ */ new Set(), W = world(g), doBake = opt.bake !== false && !opt.keep;
    J.nodes = J.nodes || [];
    const lodOf = new Set((J.meshes || []).flatMap((m) => ((m.extras || {}).lod || []).map((l) => l.mesh)));
    J.nodes.forEach((nd, ni) => {
      if (nd.mesh === void 0 || seen.has(nd.mesh) || lodOf.has(nd.mesh)) return;
      seen.add(nd.mesh);
      for (const p of J.meshes[nd.mesh].primitives) {
        if ((p.mode ?? 4) !== 4) continue;
        const A = {};
        for (const [k, i] of Object.entries(p.attributes)) {
          const d = g.val(i);
          A[k] = { d, n: d.length / J.accessors[i].count };
        }
        const n = A.POSITION.d.length / 3, I = p.indices !== void 0 ? Uint32Array.from(g.raw(p.indices)) : Uint32Array.from({ length: n - n % 3 }, (_, i) => i);
        P.push({ p, ni, A, I, skip: !!p.targets, skin: nd.skin !== void 0 && !!A.JOINTS_0 });
      }
    });
    if (!P.length) throw new Error("There are no meshes in this file.");
    const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (const p of P) {
      p.V = posed(g, p.ni, p.A, W);
      for (let i = 0; i < p.V.length; i++) {
        const k = i % 3;
        if (p.V[i] < lo[k]) lo[k] = p.V[i];
        if (p.V[i] > hi[k]) hi[k] = p.V[i];
      }
    }
    const size = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1, n0 = P.reduce((s, p) => s + p.I.length / 3, 0);
    say(`${fmt(n0)} triangles, ${P.length} mesh${P.length > 1 ? "es" : ""}${g.packed.length ? ", " + g.packed.join(" and ") + " unpacked" : ""}`);
    let gone = 0;
    for (const p of P) {
      if (p.skip) continue;
      const local = size / Math.max(1e-12, spread(p.V) / (spread(p.A.POSITION.d) || 1));
      if (!p.A.NORMAL) p.A.NORMAL = { d: normals(p.A.POSITION.d, p.I, local), n: 3 };
      if (opt.keep) continue;
      const r = weld(p.A, p.I, local);
      p.A = r.A;
      p.I = r.I;
      gone += r.gone;
      p.V = posed(g, p.ni, p.A, W);
    }
    let L = P.filter((p) => !p.skip && p.I.length);
    const n1 = L.reduce((s, p) => s + p.I.length / 3, 0);
    say(`joined equal corners: ${fmt(n1)} triangles (${sec()})`);
    const mat = (p) => (J.materials || [])[p.p.material] || {}, seeThrough = (m) => m.alphaMode === "BLEND" || m.alphaMode === "MASK" || !!(m.extensions || {}).KHR_materials_transmission || !!(m.extras || {}).glass;
    let pool = null;
    if (env.pool && n1 > 1e5) pool = await env.pool();
    let hid = 0;
    if (opt.hidden !== false) {
      const poses = [L.map((p) => p.V)];
      (J.animations || []).slice(0, 24).forEach((_, i) => {
        const l = clipLength(g, i);
        for (const f of opt.keep ? [0.2, 0.5, 0.8] : [0.3, 0.7]) {
          const w = world(g, i, l * f);
          poses.push(L.map((p) => posed(g, p.ni, p.A, w)));
        }
      });
      const R2 = L.map((p) => p.skin ? randomPoses({ ...p.A, POSITION: { d: p.V } }, joints(g, p.ni, W), 2) : null);
      if (R2.some(Boolean)) for (let k = 0; k < 2; k++) poses.push(L.map((p, i) => R2[i] ? R2[i][k] : p.V));
      const off = [0];
      for (const p of L) off.push(off[off.length - 1] + p.V.length / 3);
      const PV = poses.map((q) => {
        const v = new Float32Array(off[off.length - 1] * 3);
        q.forEach((d, i) => v.set(d, off[i] * 3));
        return v;
      }), MS = L.map((p, i) => ({ I: p.I.map((x) => x + off[i]), glass: seeThrough(mat(p)), double: !!mat(p).doubleSided })), r = await hidden(PV, MS, { size, say, pool, dirs: n1 > 4e5 ? 32 : 40 });
      hid = r.hidden;
      if (hid > n1 * 2e-3) L.forEach((p, i) => {
        const k = r.keep[i], I = new Uint32Array(k.reduce((a, b) => a + b, 0) * 3);
        let w = 0;
        for (let t = 0; t < k.length; t++) if (k[t]) {
          I[w++] = p.I[t * 3];
          I[w++] = p.I[t * 3 + 1];
          I[w++] = p.I[t * 3 + 2];
        }
        p.I = I;
      });
      else hid = 0;
      L = L.filter((p) => p.I.length || (p.empty = true, false));
      if (hid) say(`${fmt(hid)} triangles inside the model that nobody can see are gone (${sec()})`);
    }
    const N3 = (p) => {
      const n = p.A.NORMAL.d;
      return p.skin ? n : turn(n, W[p.ni]);
    };
    let shapes = null;
    if (opt.crisp) {
      shapes = [];
      for (const p of L) {
        if (p.poses || p.skin && bends(p.A)) continue;
        const r = crisp(p.V, N3(p), p.I, size, opt.crisp === true ? 4e-3 : +opt.crisp);
        if (!r) continue;
        shapes.push(r.info);
        p.A = { ...p.A, POSITION: { d: unpose(g, p.ni, p.A, W, p.V, r.V), n: 3 }, NORMAL: { d: p.skin ? r.N : unturn(r.N, W[p.ni]), n: 3 } };
        p.V = r.V;
      }
      const c = shapes.reduce((a, s) => [a[0] + s.planes, a[1] + s.cylinders, Math.max(a[2], s.moved)], [0, 0, 0]), t = `${c[0]} flat and ${c[1]} round faces were made true`;
      say(`${t} (${sec()})`);
      notes.push(c[0] + c[1] ? `${t}; no point moved more than ${(100 * c[2]).toFixed(2)} % of the size` : "no large flat or round faces found to make true");
    }
    const rough = (p) => {
      const m = mat(p), r = m.pbrMetallicRoughness || {}, M = r.metallicFactor ?? 1, R2 = r.roughnessFactor ?? 1;
      return p.p.material === void 0 ? 0.8 : r.metallicRoughnessTexture ? Math.max(0.5, R2 * 0.6) : M > 0.5 ? Math.min(R2, 0.8) : R2;
    };
    for (const p of L) p.poses = p.skin && bends(p.A) ? randomPoses({ ...p.A, POSITION: { d: p.V } }, joints(g, p.ni, W)) : null;
    const total = L.reduce((s, p) => s + p.I.length, 0) / 3;
    const make = (p, waive, x = {}) => primJob({ ...p.A, POSITION: { d: p.V, n: 3 }, NORMAL: { d: N3(p), n: 3 } }, p.I, { tol: size * tolK, rough: waive ? 0.8 : rough(p), waive, poses: p.poses, keep: !!(mat(p).extras || {}).bump, target: target ? Math.max(12, target * p.I.length / 3 / total) : 0, move: opt.move !== false, mirror: opt.mirror !== false, ...opt.bent ? { bent: opt.bent } : {}, ...opt.uv ? { uv: opt.uv } : {}, ...x });
    const names = typeof opt.protect === "string" ? opt.protect.toLowerCase().split(",").map((q) => q.trim()).filter(Boolean) : null, FACE = /* @__PURE__ */ new Set(["head", "face", "jaw", "eye", "eyes", "mouth", "hand", "hands", "finger", "fingers", "thumb", "index", "pinky"]), care = opt.protect === false || opt.keep ? null : { test: (n) => {
      const w = n.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
      return names ? names.some((q) => w.includes(q)) : w.split(/[^a-z]+/).some((q) => FACE.has(q));
    } }, bones = (p) => J.skins[J.nodes[p.ni].skin].joints.map((j) => care.test(J.nodes[j].name || ""));
    const guard = (p) => !!care && p.skin && bones(p).some(Boolean), guarded = (p) => {
      if (!guard(p)) return [new Uint32Array(0), p.I];
      const B = bones(p), Jn = p.A.JOINTS_0.d, W2 = p.A.WEIGHTS_0.d, on = (i) => {
        let s = 0, t = 0;
        for (let k = 0; k < 4; k++) {
          t += W2[i * 4 + k];
          if (B[Jn[i * 4 + k]]) s += W2[i * 4 + k];
        }
        return s > 0.5 * t;
      }, a = [], b = [];
      for (let t = 0; t < p.I.length; t += 3) (on(p.I[t]) || on(p.I[t + 1]) || on(p.I[t + 2]) ? a : b).push(p.I[t], p.I[t + 1], p.I[t + 2]);
      return [Uint32Array.from(a), Uint32Array.from(b)];
    };
    const flat = (p) => ({ ...p.A, POSITION: { d: p.V, n: 3 }, NORMAL: { d: N3(p), n: 3 } }), full = (i) => {
      const p = L[i];
      p.A = p.A0;
      p.V = p.V0;
      p.dense = null;
      return p;
    };
    const run = async (list, waive, x) => {
      if (opt.keep) return list.map((p) => ({ I: p.I, from: p.I.length / 3, to: p.I.length / 3, ok: true, tries: [], check: null }));
      if (!opt.small && !list.some(guard)) {
        const J3 = list.map((p, i) => make(p, waive[i], x)), Q2 = await reduceAll({ prims: J3, weld: size * 1e-6 }, pool || void 0, say);
        return Q2.map((r, i) => ({ ...r, A: r.moved && dress(flat(list[i]), r.moved, J3[i].groups, J3[i].stride) }));
      }
      const J2 = [], cut2 = list.map((p, i) => {
        const [near, rest] = guarded(p), [a, b] = opt.small ? bySize(p.V, rest, size * 0.03) : [rest, []];
        return [[near, tolK * 0.55], [a, tolK], [b, tolK * (opt.small || 1)]].filter((q) => q[0].length).map(([I, k]) => {
          J2.push(make({ ...p, I }, waive[i], { tol: size * k, ...x }));
          return J2.length - 1;
        });
      }), Q = await reduceAll({ prims: J2, weld: size * 1e-6, min: 12 }, pool || void 0, say);
      return cut2.map((c, i) => {
        const q = c.map((k) => Q[k]), n = q.reduce((s, r) => s + r.I.length, 0), I = new Uint32Array(n);
        let o = 0;
        let A = null;
        c.forEach((k) => {
          const r = Q[k];
          I.set(r.I, o);
          o += r.I.length;
          if (r.moved) {
            const F = flat(list[i]);
            A = dress(F, r.moved, J2[k].groups, J2[k].stride, A || F);
          }
        });
        return { ...q[0], A, moved: null, I, from: list[i].I.length / 3, to: n / 3, ok: q.some((r) => r.ok) };
      });
    };
    const wear = (i) => {
      const p = L[i], A = R[i].A;
      p.A = p.A0;
      p.V = p.V0;
      p.dense = null;
      if (!A) return;
      const o = p.A0, w = A.WEIGHTS_0 ? { JOINTS_0: A.JOINTS_0, WEIGHTS_0: A.WEIGHTS_0 } : {}, k = { ...o, ...w };
      p.A = { ...k, POSITION: { d: unpose(g, p.ni, k, W, posed(g, p.ni, k, W), A.POSITION.d), n: 3 }, NORMAL: { d: p.skin ? A.NORMAL.d : unturn(A.NORMAL.d, W[p.ni]), n: 3 } };
      for (const q of ["TEXCOORD_0", "COLOR_0"]) if (A[q]) p.A[q] = A[q];
      p.V = A.POSITION.d;
    };
    for (const p of L) {
      p.A0 = p.A;
      p.V0 = p.V;
    }
    let can = L.map((p) => doBake && !(mat(p).extras || {}).bump && !!p.A.TEXCOORD_0 && p.p.material !== void 0 && !(mat(p).normalTexture || {}).texCoord), R = await run(L, can);
    const maps = /* @__PURE__ */ new Map();
    say(`reduced to ${fmt(R.reduce((s, r) => s + r.to, 0))} triangles (${sec()})`);
    L.forEach((p, i) => {
      wear(i);
      if (can[i] && R[i].to < R[i].from) {
        p.A = { ...p.A, NORMAL: { d: settle(p.A.POSITION.d, p.A.NORMAL.d, R[i].I), n: 3 } };
      }
    });
    const mats = /* @__PURE__ */ new Map();
    L.forEach((p, i) => {
      if (can[i]) mats.set(p.p.material, [...mats.get(p.p.material) || [], i]);
    });
    const bad = /* @__PURE__ */ new Set();
    for (const [mi, ids] of mats) {
      if (L.some((p, i) => p.p.material === mi && !can[i]) || P.some((p) => p.skip && p.p.material === mi)) {
        bad.add(mi);
        continue;
      }
      const m = J.materials[mi], nt = m.normalTexture, bt = (m.pbrMetallicRoughness || {}).baseColorTexture, cap = opt.map || 4096, get = async (t) => {
        const i = g.imageOf(t.index), b2 = g.image(i);
        return b2 ? env.decode(b2, J.images[i].mimeType, cap) : null;
      };
      let im = nt ? await get(nt) : null;
      const ref = im || (bt ? await get(bt) : null) || { w: 1024, h: 1024 };
      let k = Math.max(ref.w, ref.h) > cap ? cap / Math.max(ref.w, ref.h) : !opt.mapSame && Math.max(ref.w, ref.h) < 2048 ? Math.min(cap, 2048) / Math.max(ref.w, ref.h) : 1;
      const w = Math.round(ref.w * k), h = Math.round(ref.h * k);
      let nm = im && (k === 1 ? im.rgb : resize(im.rgb, im.w, im.h, w, h));
      if (nm && (nt.scale ?? 1) !== 1) {
        nm = nm.slice();
        for (let i = 0; i < nm.length; i += 3) {
          const x = (nm[i] / 127.5 - 1) * nt.scale, y = (nm[i + 1] / 127.5 - 1) * nt.scale, z = nm[i + 2] / 127.5 - 1, l = Math.hypot(x, y, z) || 1;
          nm[i] = (x / l + 1) * 127.5;
          nm[i + 1] = (y / l + 1) * 127.5;
          nm[i + 2] = (z / l + 1) * 127.5;
        }
      }
      im = null;
      const cat = (f, S, from = -1) => {
        const X = ids.map((i) => f(i)), o = new S(X.reduce((s, x) => s + x.length, 0));
        let at = 0, base = from;
        X.forEach((x, q) => {
          if (from >= 0) for (let i = 0; i < x.length; i++) o[at + i] = x[i] + base;
          else o.set(x, at);
          at += x.length;
          base += L[ids[q]].V.length / 3;
        });
        return o;
      };
      say(`moving fine detail into a ${w} x ${h} normal map`);
      const two = (a, b2) => {
        const o = new Float32Array(a.length + b2.length);
        o.set(a);
        o.set(b2, a.length);
        return o;
      }, dn = (i) => {
        const p = L[i], q = p.A;
        p.A = p.A0;
        const x = N3(p);
        p.A = q;
        return x;
      }, nV = ids.reduce((s, i) => s + L[i].V.length / 3, 0), NN = two(cat(dn, Float32Array), cat((i) => N3(L[i]), Float32Array));
      const UU = two(cat((i) => L[i].A0.TEXCOORD_0.d, Float32Array), cat((i) => L[i].A.TEXCOORD_0.d, Float32Array)), VV = two(cat((i) => L[i].V0, Float32Array), cat((i) => L[i].V, Float32Array)), low = cat((i) => R[i].I, Uint32Array, nV), tan = opt.engine ? tangents(VV, NN, UU, low) : void 0;
      if (tan) {
        let o = nV;
        for (const i of ids) {
          const k2 = L[i].V.length / 3;
          L[i].tan = tan.slice(o * 4, (o + k2) * 4);
          o += k2;
        }
      }
      const b = await bakeAll({ w, h, tan, V: VV, N: NN, n2: NN, U: UU, hi: cat((i) => L[i].I, Uint32Array, 0), lo: low, nm }, pool);
      say(`normal map: ${(100 * b.cover).toFixed(0)} % used, ${(100 * b.clash).toFixed(1)} % overlaps${env.debug ? ", steep " + (100 * b.steep).toFixed(2) + " astray " + (100 * b.astray).toFixed(2) : ""} (${sec()})`);
      if (b.clash > 0.02 || b.steep > 0.03) {
        bad.add(mi);
        notes.push(`${m.name || "material " + mi}: texture areas are used twice, so no bake; shading limits kept instead`);
        continue;
      }
      maps.set(mi, { w, h, rgb: b.map });
    }
    if (bad.size) {
      can = L.map((p, i) => can[i] && !bad.has(p.p.material));
      const ids = L.map((_, i) => i).filter((i) => bad.has(L[i].p.material)), R2 = await run(ids.map(full), ids.map(() => false));
      ids.forEach((i, k) => {
        R[i] = R2[k];
        wear(i);
      });
    }
    if (!opt.strict) {
      const ids = L.map((_, i) => i).filter((i) => !(can[i] && maps.has(L[i].p.material)) && R[i].from > 1e5 && R[i].to > 0.5 * R[i].from);
      if (ids.length) {
        const R3 = await run(ids.map(full), ids.map(() => true));
        ids.forEach((i, k) => {
          if (R3[k].ok) R[i] = R3[k];
          wear(i);
        });
        notes.push(`${ids.length} dense mesh(es) without a baked normal map: the finest scan bumps were smoothed (shape, texture and colour limits held)`);
      }
    }
    const LV = opt.lods === true ? [0.3, 0.1] : opt.lods || [], lodI = [];
    for (const below of LV) {
      const tol = size * 1.2 / (1080 * below), last = R.map((r, i) => lodI.length ? lodI[lodI.length - 1][i] : r.I), prims = L.map((p, i) => {
        const j = primJob({ ...p.A, POSITION: { d: p.V, n: 3 }, NORMAL: { d: N3(p), n: 3 } }, last[i], { tol, waive: true, poses: null, ease: 4, loose: true });
        j.look = false;
        for (const q2 of j.groups) q2.w *= 0.35;
        return j;
      });
      const q = await reduceAll({ prims, weld: size * 1e-6, min: 100, flags: ["Prune"] }, void 0, () => {
      });
      lodI.push(q.map((r) => r.I));
      if (env.debug) q.forEach((r) => console.log("   lod", below, r.from, r.to, JSON.stringify(r.tries)));
      say(`for distance (under ${Math.round(below * 100)} % of the screen): ${fmt(q.reduce((s, r) => s + r.to, 0))} triangles (${sec()})`);
    }
    L.forEach((p, i) => {
      const F = R[i].I, n = p.A.POSITION.d.length / 3, to = new Int32Array(n).fill(-1), order = [];
      for (const v of F) if (to[v] < 0) {
        to[v] = order.length;
        order.push(v);
      }
      const at = {};
      if (maps.has(p.p.material)) {
        p.A = { ...p.A };
        delete p.A.TANGENT;
        if (p.tan) {
          let d = p.tan;
          if (!p.skin) {
            const t3 = new Float32Array(d.length / 4 * 3);
            for (let k = 0; k < t3.length / 3; k++) for (let j = 0; j < 3; j++) t3[k * 3 + j] = d[k * 4 + j];
            const q = unturn(t3, W[p.ni]);
            d = d.slice();
            for (let k = 0; k < q.length / 3; k++) for (let j = 0; j < 3; j++) d[k * 4 + j] = q[k * 3 + j];
          }
          p.A.TANGENT = { d, n: 4 };
        }
      }
      for (const [k, { d, n: m }] of Object.entries(p.A)) {
        const old = p.p.attributes[k] !== void 0 ? J.accessors[p.p.attributes[k]] : null, x = new Float32Array(order.length * m);
        order.forEach((v, q) => {
          for (let j = 0; j < m; j++) x[q * m + j] = d[v * m + j];
        });
        let y = x, ex = {};
        if (/^JOINTS/.test(k)) y = (old.componentType === 5121 ? Uint8Array : Uint16Array).from(x);
        else if (/^(COLOR|WEIGHTS)/.test(k) && old.normalized) {
          const S = CT[old.componentType], q = MX[old.componentType];
          y = S.from(x, (v) => Math.round(Math.min(1, Math.max(0, v)) * q));
          ex = { normalized: true };
        }
        at[k] = g.add(y, m === 1 ? "SCALAR" : "VEC" + m, k === "POSITION" ? { minmax: true } : ex);
      }
      const put = (I) => {
        const Y = new Uint32Array(I.length);
        for (let q = 0; q < I.length; q++) Y[q] = to[I[q]];
        return g.add(order.length < 65535 ? Uint16Array.from(Y) : Y, "SCALAR");
      };
      p.p.attributes = at;
      p.p.indices = put(F);
      p.lod = lodI.map((X) => X[i].length ? put(X[i]) : -1);
    });
    for (const p of P) if (p.empty) J.meshes.forEach((m) => {
      m.primitives = m.primitives.filter((q) => q !== p.p || m.primitives.length === 1);
    });
    if (LV.length) {
      const by = /* @__PURE__ */ new Map();
      L.forEach((p) => {
        const mi = J.nodes[p.ni].mesh;
        by.set(mi, [...by.get(mi) || [], p]);
      });
      for (const [mi, ps] of by) {
        const m = J.meshes[mi], n = R.reduce((s, r, i) => s + (ps.includes(L[i]) ? r.to : 0), 0);
        let before = n;
        const lod = [];
        LV.forEach((below, k) => {
          const t = ps.reduce((s, p) => s + (p.lod[k] < 0 ? 0 : J.accessors[p.lod[k]].count / 3), 0);
          if (t > before * 0.75) return;
          before = t;
          J.meshes.push({ name: (m.name || "mesh") + "_far" + (k + 1), primitives: ps.filter((p) => p.lod[k] >= 0).map((p) => ({ ...p.p, indices: p.lod[k] })) });
          lod.push({ mesh: J.meshes.length - 1, below });
        });
        if (lod.length) m.extras = { ...m.extras, lod };
      }
    }
    for (const [mi, m] of maps) {
      const e = await env.encode(m.rgb, m.w, m.h, !!opt.pack);
      (J.images = J.images || []).push({ mimeType: e.mime, _data: e.data });
      (J.textures = J.textures || []).push(e.mime === "image/webp" ? { extensions: { EXT_texture_webp: { source: J.images.length - 1 } }, ...(J.samplers || []).length ? { sampler: 0 } : {} } : { source: J.images.length - 1, ...(J.samplers || []).length ? { sampler: 0 } : {} });
      J.materials[mi].normalTexture = { index: J.textures.length - 1 };
    }
    if (pool) pool.end();
    const out = g.write(opt.pack ? await packer() : void 0), n2 = facts(sound(await Glb.open(out, env))), chk = R.map((r) => r.check).filter(Boolean);
    if (target && n2 > target * 1.02) notes.push(`target ${fmt(target)} not reached: ${fmt(n2)} is the least this level allows; use level game, or accept it`);
    return { bytes: out, report: { triangles: [n0, n1, n2], hidden: hid, joined: gone, level, target: target || null, size, mb: [+(bytes.length / 1e6).toFixed(2), +(out.length / 1e6).toFixed(2)], baked: [...maps.keys()].map((i) => J.materials[i].name || i), moved: Math.max(0, ...chk.map((c) => c.d99)) * tolK, lods: lodI.map((X, k) => [LV[k], X.reduce((s, x) => s + x.length / 3, 0)]), shapes, notes, seconds: +((Date.now() - T0) / 1e3).toFixed(1), safe: R.every((r) => r.ok || r.from < 400 || r.to === r.from), meshes: R.map((r) => ({ n: r.from, to: r.to, ok: r.ok, tries: r.tries, check: r.check })) } };
  }
  var spread = (V) => {
    const lo = [1e30, 1e30, 1e30], hi = [-1e30, -1e30, -1e30];
    for (let i = 0; i < V.length; i++) {
      const k = i % 3;
      if (V[i] < lo[k]) lo[k] = V[i];
      if (V[i] > hi[k]) hi[k] = V[i];
    }
    return Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  };
  function turn(n, m) {
    const c = [m[5] * m[10] - m[6] * m[9], m[6] * m[8] - m[4] * m[10], m[4] * m[9] - m[5] * m[8], m[9] * m[2] - m[10] * m[1], m[10] * m[0] - m[8] * m[2], m[8] * m[1] - m[9] * m[0], m[1] * m[6] - m[2] * m[5], m[2] * m[4] - m[0] * m[6], m[0] * m[5] - m[1] * m[4]], s = Math.sign(m[0] * c[0] + m[1] * c[1] + m[2] * c[2]) || 1, o = new Float32Array(n.length);
    for (let i = 0; i < n.length; i += 3) {
      const v = [0, 1, 2].map((k) => s * (c[k] * n[i] + c[3 + k] * n[i + 1] + c[6 + k] * n[i + 2])), l = Math.hypot(...v) || 1;
      o[i] = v[0] / l;
      o[i + 1] = v[1] / l;
      o[i + 2] = v[2] / l;
    }
    return o;
  }
  function settle(V, N, I) {
    const F = new Float32Array(I.length), at = /* @__PURE__ */ new Map(), O = N.slice(), key = (v) => V[v * 3] + "," + V[v * 3 + 1] + "," + V[v * 3 + 2];
    let bad = 0;
    const lean = /* @__PURE__ */ new Set();
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], u = [0, 1, 2].map((k) => V[b + k] - V[a + k]), v = [0, 1, 2].map((k) => V[c + k] - V[a + k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
      for (let k = 0; k < 3; k++) F[t + k] = n[k] / l;
      for (const x of [a, b, c]) if (F[t] * N[x] + F[t + 1] * N[x + 1] + F[t + 2] * N[x + 2] < 0.45) lean.add(key(x / 3));
    }
    if (!lean.size) return O;
    for (let t = 0; t < I.length; t++) {
      const k = key(I[t]);
      if (!lean.has(k)) continue;
      const f = Math.floor(t / 3) * 3, q = t % 3, a = I[t] * 3, b = I[f + (q + 1) % 3] * 3, c = I[f + (q + 2) % 3] * 3;
      let d = 0, x = 0, y = 0;
      for (let j = 0; j < 3; j++) {
        const u = V[b + j] - V[a + j], v = V[c + j] - V[a + j];
        d += u * v;
        x += u * u;
        y += v * v;
      }
      const w = Math.acos(Math.max(-1, Math.min(1, d / Math.sqrt(x * y || 1))));
      let s = at.get(k);
      if (!s) at.set(k, s = [0, 0, 0]);
      for (let j = 0; j < 3; j++) s[j] += F[f + j] * w;
    }
    for (const v of new Set(I)) {
      const s = at.get(key(v));
      if (!s) continue;
      const l = Math.hypot(...s);
      if (l > 1e-6) for (let j = 0; j < 3; j++) O[v * 3 + j] = s[j] / l;
    }
    return O;
  }
  var unturn = (n, m) => {
    const o = new Float32Array(n.length);
    for (let i = 0; i < n.length; i += 3) {
      const v = [0, 1, 2].map((k) => m[k * 4] * n[i] + m[k * 4 + 1] * n[i + 1] + m[k * 4 + 2] * n[i + 2]), l = Math.hypot(...v) || 1;
      o[i] = v[0] / l;
      o[i + 1] = v[1] / l;
      o[i + 2] = v[2] / l;
    }
    return o;
  };
  function unpose(g, ni, A, W, V0, V1) {
    const L = A.POSITION.d, o = L.slice(), nd = g.J.nodes[ni], s = nd.skin !== void 0 && A.JOINTS_0 ? g.J.skins[nd.skin] : null, ib = s && s.inverseBindMatrices !== void 0 ? g.val(s.inverseBindMatrices) : null, M = s ? s.joints.map((j, k) => ib ? mul(W[j], ib.subarray(k * 16, k * 16 + 16)) : W[j]) : null, inv = (m) => {
      const [a, b, c, , d, e, f, , p, q, r] = m, A2 = e * r - f * q, B = f * p - d * r, C = d * q - e * p, D = a * A2 + b * B + c * C || 1;
      return [A2 / D, (c * q - b * r) / D, (b * f - c * e) / D, B / D, (a * r - c * p) / D, (c * d - a * f) / D, C / D, (b * p - a * q) / D, (a * e - b * d) / D];
    }, K = M ? M.map(inv) : [inv(W[ni])];
    for (let i = 0; i < L.length / 3; i++) {
      const d = [0, 1, 2].map((k) => V1[i * 3 + k] - V0[i * 3 + k]);
      if (!d[0] && !d[1] && !d[2]) continue;
      let b = 0;
      if (M) {
        b = 0;
        let w = -1;
        for (let q = 0; q < 4; q++) if (A.WEIGHTS_0.d[i * 4 + q] > w) {
          w = A.WEIGHTS_0.d[i * 4 + q];
          b = A.JOINTS_0.d[i * 4 + q];
        }
      }
      const m = K[b];
      for (let k = 0; k < 3; k++) o[i * 3 + k] += m[k] * d[0] + m[3 + k] * d[1] + m[6 + k] * d[2];
    }
    return o;
  }
  var joints = (g, ni, W) => g.J.skins[g.J.nodes[ni].skin].joints.map((j) => [W[j][12], W[j][13], W[j][14]]);
  function resize(a, w, h, W, H) {
    const o = new Uint8Array(W * H * 3), kx = w / W, ky = h / H;
    for (let y = 0; y < H; y++) {
      const Y = Math.max(0, Math.min(h - 1, (y + 0.5) * ky - 0.5)), y0 = Math.floor(Y), y1 = Math.min(h - 1, y0 + 1), fy = Y - y0;
      for (let x = 0; x < W; x++) {
        const X = Math.max(0, Math.min(w - 1, (x + 0.5) * kx - 0.5)), x0 = Math.floor(X), x1 = Math.min(w - 1, x0 + 1), fx = X - x0;
        for (let k = 0; k < 3; k++) o[(y * W + x) * 3 + k] = (a[(y0 * w + x0) * 3 + k] * (1 - fx) + a[(y0 * w + x1) * 3 + k] * fx) * (1 - fy) + (a[(y1 * w + x0) * 3 + k] * (1 - fx) + a[(y1 * w + x1) * 3 + k] * fx) * fy + 0.5;
      }
    }
    return o;
  }

  // src/reduce/pool.mjs
  var node = typeof process !== "undefined" && process.versions && process.versions.node;
  var made = /* @__PURE__ */ new WeakMap();
  var share = (a) => {
    if (!a || !ArrayBuffer.isView(a)) return a;
    if (!made.has(a)) made.set(a, shareable(a));
    return made.get(a);
  };
  var shareable = (a) => {
    if (!a || !node || !ArrayBuffer.isView(a) || a.buffer instanceof SharedArrayBuffer) return a;
    const b = new a.constructor(new SharedArrayBuffer(a.byteLength));
    b.set(a);
    return b;
  };
  function serve(post) {
    let P = null, job = null;
    return async (m) => {
      await ready;
      if (m.kind === "load") {
        P = m.P;
        job = m.job;
        if (m.tree) P.T0 = new Tree(P.V, P.I0, m.tree);
        return post({ id: m.id, r: true });
      }
      try {
        const r = m.kind === "cut" ? firstCut(P, m.a) : m.kind === "see" ? look(m.a) : m.kind === "snap" ? snap(m.a) : m.kind === "over" ? lookOver(P, m.a) : m.kind === "bake" ? bake(m.a) : attempt(P, job, m.a);
        post({ id: m.id, r });
      } catch (e) {
        post({ id: m.id, err: String(e && e.stack || e) });
      }
    };
  }
  async function makePool(size, spawn) {
    const W = [], wait = /* @__PURE__ */ new Map();
    let id = 0, next = 0;
    const free = [], queue = [];
    for (let i = 0; i < size; i++) {
      const w = await spawn((m) => {
        const q = wait.get(m.id);
        wait.delete(m.id);
        if (q) m.err ? q[1](new Error(m.err)) : q[0](m.r);
      });
      W.push(w);
      free.push(i);
    }
    const ask = (i, m) => new Promise((a, b) => {
      m.id = ++id;
      wait.set(m.id, [a, b]);
      W[i].postMessage(m);
    }), pump = () => {
      while (free.length && queue.length) {
        const i = free.pop(), [m, a, b] = queue.shift();
        ask(i, m).then(a, b).finally(() => {
          free.push(i);
          pump();
        });
      }
    };
    return { size, async load(P, job) {
      const t = P.T0 && P.T0.arrays(), Q = { V: shareable(P.V), X: shareable(P.X), S: P.S, I0: shareable(P.I0), groups: P.groups, tol: P.tol, loose: P.loose, look: P.look, tear: P.tear, move: P.move, plane: P.plane, R: shareable(P.R) }, tree = t && Object.fromEntries(Object.entries(t).map(([k, v]) => [k, shareable(v)]));
      await Promise.all(W.map((_, i) => ask(i, { kind: "load", P: Q, job: { flags: job.flags, samples: job.samples, corners: job.corners }, tree })));
    }, run(P, job, kind, a) {
      if (kind === "see" || kind === "snap" || kind === "bake") a = Object.fromEntries(Object.entries(a).map(([k, v]) => [k, share(v)]));
      return new Promise((x, y) => {
        queue.push([{ kind, a }, x, y]);
        pump();
      });
    }, end() {
      W.forEach((w) => w.terminate());
    } };
  }

  // src/reduce/lab/draco.js
  var mod = null;
  var G = globalThis;
  function draco(base) {
    return mod || (mod = (async () => {
      if (!G.LabDraco) {
        const src = (base || "") + "lab-draco.js";
        if (typeof document === "undefined") G.importScripts(src);
        else await new Promise((a, b) => {
          const s = document.createElement("script");
          s.src = src;
          s.onload = a;
          s.onerror = () => b(new Error("could not fetch " + src));
          document.head.append(s);
        });
      }
      return G.LabDraco();
    })().catch((e) => {
      mod = null;
      throw e;
    }));
  }

  // src/reduce/lab/worker.js
  var inWorker = typeof document === "undefined" && typeof postMessage === "function";
  globalThis.LabSlim = { slim, draco };
  if (inWorker) {
    const wait = /* @__PURE__ */ new Map();
    let id = 0, helper = null, base = "";
    const ask = (kind, a, move) => new Promise((x, y) => {
      wait.set(++id, [x, y]);
      postMessage({ ask: kind, id, a }, move || []);
    });
    onmessage = async (e) => {
      const m = e.data;
      if (m.answer) {
        const w = wait.get(m.answer);
        wait.delete(m.answer);
        if (w) m.err ? w[1](new Error(m.err)) : w[0](m.r);
        return;
      }
      if (m.kind) {
        helper = helper || serve((r) => postMessage(r));
        return helper(m);
      }
      if (!m.slim) return;
      base = m.base || "";
      const n = m.cores || 1, env = { say: (t) => postMessage({ say: t }), draco: () => draco(base), decode: (b, mime, cap) => {
        const c = b.slice();
        return ask("decode", { b: c, mime, cap }, [c.buffer]);
      }, encode: (rgb, w, h, small) => ask("encode", { rgb, w, h, small }, [rgb.buffer]) };
      if (n > 1 && typeof Worker === "function") env.pool = () => makePool(n, async (on) => {
        const w = new Worker(self.location.href);
        w.onmessage = (e2) => on(e2.data);
        return w;
      }).catch(() => null);
      try {
        const r = await slim(new Uint8Array(m.bytes), m.opt, env);
        postMessage({ done: r }, [r.bytes.buffer]);
      } catch (e2) {
        postMessage({ failed: String(e2 && e2.message || e2) });
      }
    };
  }
})();
