// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"

)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	arena.Start(cross(cur), 200, 1, 1980)
	for arena.Step(cross(cur), 120) > 0 {
	}
	println(arena.ClassicText())
}

// Output:
// Stein and Rapoport 523066
// Grofman 522800
// Shubik 512333
// Tit For Tat 502733
// Nydegger 502400
// Tideman and Chieruzzi 502266
// Grudger (Friedman) 489666
// Davis 485533
// Graaskamp 443933
// Downing 433466
// Feld 395866
// Joss 358133
// Tullock 345533
// Anonymous 341333
// Random 327800

// Gas:
// 1714182996

// Storage:
// gno.land/r/g10vhfeyp4a9sntnd8lt4jjk02j2pztw0x09zvy2/feld: 178
// gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena: 42334
// gno.land/r/g1632896qktr029ltftxuge4wkj98fxy2xx2qngu/joss: 178
// gno.land/r/g17wsqfxsk2mgxr9lcpms86wdtaa7s6svll4fv06/tullock: 178
// gno.land/r/g183wtj820uc649d7a4g45ec3xdc4vdr20ht6m82/random: 178
// gno.land/r/g1g26utxtp49k7ykrk6xy0md99ajgwh6n9yltw54/grofman: 177
// gno.land/r/g1gutkcfmjefcffg3affjacjledfjs9zsy5j90d0/grudger: 177
// gno.land/r/g1hrz9mzw38vf5ueathtmn3h5rsum4v0ty9kwf9h/graaskamp: 177
// gno.land/r/g1lx8ytk0gqfy0npm0z93htaajwkxmp5s7vl8dsr/tidemanchieruzzi: 177
// gno.land/r/g1my6ey2yrc0as6vkjkqnkaejxh5eg8pw9s44kf2/davis: 177
// gno.land/r/g1nhpuhqvgs54dewz8a0hyemrt6n5vveey8pz2nh/shubik: 177
// gno.land/r/g1rkrd3c3jrvfzqf7ueepqdy46j28a5daz53ys0u/nydegger: 177
// gno.land/r/g1t9su0ksjsgctq5jl07wswcp6433hf9uwnl0tk6/downing: 177
// gno.land/r/g1veezsurahl9p54frzw6pj39f7ueapha8g9zqyx/steinrapoport: 177
// gno.land/r/g1wq8plucx04yzkgctjeegklxc0t2gk5rwx6u8c7/anonymous: 178
// gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft: 177
// gno.land/r/tavern/main: 0
// gno.land/r/tavern/setup: 0
