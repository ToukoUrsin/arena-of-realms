// Package setup enters the 15 legends for the arena filetests (test only).
package setup

import (
	"gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft"
	"gno.land/r/g1lx8ytk0gqfy0npm0z93htaajwkxmp5s7vl8dsr/tidemanchieruzzi"
	"gno.land/r/g1rkrd3c3jrvfzqf7ueepqdy46j28a5daz53ys0u/nydegger"
	"gno.land/r/g1g26utxtp49k7ykrk6xy0md99ajgwh6n9yltw54/grofman"
	"gno.land/r/g1nhpuhqvgs54dewz8a0hyemrt6n5vveey8pz2nh/shubik"
	"gno.land/r/g1veezsurahl9p54frzw6pj39f7ueapha8g9zqyx/steinrapoport"
	"gno.land/r/g1gutkcfmjefcffg3affjacjledfjs9zsy5j90d0/grudger"
	"gno.land/r/g1my6ey2yrc0as6vkjkqnkaejxh5eg8pw9s44kf2/davis"
	"gno.land/r/g1hrz9mzw38vf5ueathtmn3h5rsum4v0ty9kwf9h/graaskamp"
	"gno.land/r/g1t9su0ksjsgctq5jl07wswcp6433hf9uwnl0tk6/downing"
	"gno.land/r/g10vhfeyp4a9sntnd8lt4jjk02j2pztw0x09zvy2/feld"
	"gno.land/r/g1632896qktr029ltftxuge4wkj98fxy2xx2qngu/joss"
	"gno.land/r/g17wsqfxsk2mgxr9lcpms86wdtaa7s6svll4fv06/tullock"
	"gno.land/r/g1wq8plucx04yzkgctjeegklxc0t2gk5rwx6u8c7/anonymous"
	"gno.land/r/g183wtj820uc649d7a4g45ec3xdc4vdr20ht6m82/random"
)

// Legends are the legend paths in 1980 paper order.
const Legends = "gno.land/r/g1zn7u4eydgf9nmjknj7cc2um9ym5gekscxq8324/tft,gno.land/r/g1lx8ytk0gqfy0npm0z93htaajwkxmp5s7vl8dsr/tidemanchieruzzi,gno.land/r/g1rkrd3c3jrvfzqf7ueepqdy46j28a5daz53ys0u/nydegger,gno.land/r/g1g26utxtp49k7ykrk6xy0md99ajgwh6n9yltw54/grofman,gno.land/r/g1nhpuhqvgs54dewz8a0hyemrt6n5vveey8pz2nh/shubik,gno.land/r/g1veezsurahl9p54frzw6pj39f7ueapha8g9zqyx/steinrapoport,gno.land/r/g1gutkcfmjefcffg3affjacjledfjs9zsy5j90d0/grudger,gno.land/r/g1my6ey2yrc0as6vkjkqnkaejxh5eg8pw9s44kf2/davis,gno.land/r/g1hrz9mzw38vf5ueathtmn3h5rsum4v0ty9kwf9h/graaskamp,gno.land/r/g1t9su0ksjsgctq5jl07wswcp6433hf9uwnl0tk6/downing,gno.land/r/g10vhfeyp4a9sntnd8lt4jjk02j2pztw0x09zvy2/feld,gno.land/r/g1632896qktr029ltftxuge4wkj98fxy2xx2qngu/joss,gno.land/r/g17wsqfxsk2mgxr9lcpms86wdtaa7s6svll4fv06/tullock,gno.land/r/g1wq8plucx04yzkgctjeegklxc0t2gk5rwx6u8c7/anonymous,gno.land/r/g183wtj820uc649d7a4g45ec3xdc4vdr20ht6m82/random"

// EnterAll enters every legend in paper order.
func EnterAll(cur realm) {
	tft.Enter(cross(cur))
	tidemanchieruzzi.Enter(cross(cur))
	nydegger.Enter(cross(cur))
	grofman.Enter(cross(cur))
	shubik.Enter(cross(cur))
	steinrapoport.Enter(cross(cur))
	grudger.Enter(cross(cur))
	davis.Enter(cross(cur))
	graaskamp.Enter(cross(cur))
	downing.Enter(cross(cur))
	feld.Enter(cross(cur))
	joss.Enter(cross(cur))
	tullock.Enter(cross(cur))
	anonymous.Enter(cross(cur))
	random.Enter(cross(cur))
}
