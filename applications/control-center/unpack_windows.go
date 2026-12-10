package main

import "errors"

// Windows apps run in place from the stick; archives are only unpacked on macOS/Linux (unpack_other.go).

func Unpack(archive, sha string) (string, error) {
	return "", errors.New("unpacking archives is only needed on macOS/Linux")
}

func prepareAppImage(src, sha string) (string, []string, error) {
	return "", nil, errors.New("AppImages run on Linux only")
}
