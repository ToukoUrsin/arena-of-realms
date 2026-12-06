// PKGPATH: gno.land/r/tavern/main
package main

import (
	"testing"

	"gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena"
	"gno.land/r/tavern/setup"
	"gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/anonclone"
)

func main(cur realm) {
	setup.EnterAll(cross(cur))
	testing.SetRealm(testing.NewUserRealm(address(arena.AdminAddr)))
	arena.SetLegends(cross(cur), setup.Legends)
	anonclone.Enter(cross(cur))
	println(arena.Challenge(cross(cur), "gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/anonclone"))
}

// Output:
// Anonymous Clone (gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/anonclone): place pending (classic tournament not finished), average 338.425 per match; outscored 4, tied 0, lost to 11 of 15 legends; fingerprint 7e1af3c155fe6207

// Gas:
// 2136688212

// Storage:
// gno.land/r/g10vhfeyp4a9sntnd8lt4jjk02j2pztw0x09zvy2/feld: 178
// gno.land/r/g15qcyfz07jss545g4ekjss8v6r7q4ptc6jgav5c/arena: 31148
// gno.land/r/g1632896qktr029ltftxuge4wkj98fxy2xx2qngu/joss: 178
// gno.land/r/g17wsqfxsk2mgxr9lcpms86wdtaa7s6svll4fv06/tullock: 178
// gno.land/r/g183wtj820uc649d7a4g45ec3xdc4vdr20ht6m82/random: 178
// gno.land/r/g1g26utxtp49k7ykrk6xy0md99ajgwh6n9yltw54/grofman: 177
// gno.land/r/g1gutkcfmjefcffg3affjacjledfjs9zsy5j90d0/grudger: 177
// gno.land/r/g1hrz9mzw38vf5ueathtmn3h5rsum4v0ty9kwf9h/graaskamp: 177
// gno.land/r/g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/anonclone: 12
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
